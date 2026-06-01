local _M = {}

-- Read required env vars once at module load so every worker shares the same
-- values and fails fast with a clear message instead of a cryptic nil-concat
-- crash on the first request.
local PUBLIC_URL     = assert(os.getenv("PUBLIC_URL"),     "env PUBLIC_URL is required")
local SESSION_SECRET = assert(os.getenv("SESSION_SECRET"), "env SESSION_SECRET is required")

local function get_opts()
    return {
        -- Discovery fetched via internal Docker URL (server-side only).
        -- http_request_decorator injects Host: localhost:8080 so Keycloak
        -- (KC_HOSTNAME_STRICT=false) builds the discovery doc with public URLs
        -- instead of its internal Docker hostname (auth:8080).
        discovery = os.getenv("KEYCLOAK_INTERNAL_DISCOVERY_URL"),
        http_request_decorator = function(req)
            req.headers = req.headers or {}
            req.headers["Host"] = "localhost:8080"
            return req
        end,
        -- Override backchannel endpoints with internal Docker URLs
        -- (the discovery doc now returns localhost:8080 URLs, which the
        -- gateway cannot reach from inside the container)
        token_endpoint = os.getenv("KEYCLOAK_TOKEN_ENDPOINT"),
        jwks_uri       = os.getenv("KEYCLOAK_JWKS_URI"),

        client_id     = os.getenv("KEYCLOAK_CLIENT_ID"),
        client_secret = os.getenv("KEYCLOAK_CLIENT_SECRET"),

        redirect_uri             = PUBLIC_URL .. "/auth/callback",
        scope                    = "openid email profile",
        session_contents         = { id_token = true, enc_id_token = true, access_token = true, user = true },
        post_logout_redirect_uri = PUBLIC_URL .. "/",

        -- Set OIDC_SSL_VERIFY=yes in production. Defaults to "no" for local
        -- HTTP dev where Keycloak is not behind TLS.
        ssl_verify = os.getenv("OIDC_SSL_VERIFY") or "no",
    }
end

-- SESSION_SECRET is read once at module load above.
-- All nginx workers share the same value so sessions written by worker N
-- are readable by worker M.
local function session_opts()
    return { secret = SESSION_SECRET }
end

-- Populate upstream headers from a successful oidc.authenticate() result.
local function set_user_headers(res)
    local user     = res.user     or {}
    local id_token = res.id_token or {}

    -- realm_access.roles is only in the access token (idToken=false by default in Keycloak).
    -- Use openidc.jwt_verify() so the signature is checked against the JWKS (cached in
    -- lua_shared_dict jwks) and expiry is enforced. Using load_jwt() would decode without
    -- verifying — an attacker who tampers with the stored access_token in the session
    -- cookie could inject arbitrary roles without detection.
    local at_payload = {}
    if res.access_token then
        local oidc = require("resty.openidc")
        local payload, jwt_err = oidc.jwt_verify(res.access_token, get_opts())
        if jwt_err then
            ngx.log(ngx.ERR, "access token verification failed: " .. tostring(jwt_err))
        else
            at_payload = payload or {}
        end
    end
    local realm_access = at_payload.realm_access or id_token.realm_access or user.realm_access or {}
    local roles        = realm_access.roles or {}

    ngx.req.set_header("X-User-ID",    id_token.sub              or user.sub              or "")
    ngx.req.set_header("X-User-Email", user.email                or id_token.email        or "")
    ngx.req.set_header("X-User-Name",  user.given_name           or id_token.given_name
                                    or user.preferred_username   or id_token.preferred_username or "")
    ngx.req.set_header("X-User-Roles",     table.concat(roles, ","))
    ngx.req.set_header("Authorization",    "Bearer " .. (res.access_token or ""))
    ngx.req.set_header("X-Internal-Token", os.getenv("INTERNAL_TOKEN") or "")
end

-- Handle the specific state/nonce mismatch errors emitted by lua-resty-openidc.
-- Destroys the stale session and redirects the browser to restart a clean flow.
-- ngx.redirect() raises an exception that unwinds the call stack — callers need
-- not check a return value; if this function returns, no redirect was issued.
local function handle_state_nonce_error(err)
    local is_state_nonce_error =
        err:find("no session state found",        1, true) or
        err:find("does not match state restored", 1, true) or
        err:find("nonce",                         1, true)

    if is_state_nonce_error then
        local session = require("resty.session").open(session_opts())
        session:destroy()
        local redirect_to = ngx.var.request_uri
        if redirect_to:find("^/auth/callback") then
            redirect_to = "/"
        end
        ngx.redirect(redirect_to)
    end
end

-- Required authentication — redirects to Keycloak if the user has no valid session.
function _M.authenticate()
    local oidc = require("resty.openidc")
    local res, err = oidc.authenticate(get_opts(), nil, nil, session_opts())

    if err then
        ngx.log(ngx.ERR, "OIDC auth error: " .. tostring(err))
        handle_state_nonce_error(err)
        ngx.exit(ngx.HTTP_INTERNAL_SERVER_ERROR)
    end

    set_user_headers(res)
end

-- Optional authentication — sets user headers if a valid session exists, but
-- allows the request through without redirecting to Keycloak if it does not.
-- Used for publicly accessible pages that can also show personalised content.
function _M.authenticate_optional()
    local oidc = require("resty.openidc")
    -- unauth_action = "pass": continue without redirect when unauthenticated.
    local res, err = oidc.authenticate(get_opts(), nil, "pass", session_opts())

    if err then
        ngx.log(ngx.WARN, "OIDC optional auth: " .. tostring(err))
        handle_state_nonce_error(err)
        -- Other errors: continue as unauthenticated rather than returning 500.
        return
    end

    if res then
        set_user_headers(res)
    end
end

function _M.logout()
    local session = require("resty.session").open(session_opts())
    local enc_id_token = session.data and session.data.enc_id_token
    session:destroy()

    -- Derive the public end_session URL from the internal token endpoint.
    -- Match both http:// and https:// so the gsub works regardless of scheme.
    local token_ep   = os.getenv("KEYCLOAK_TOKEN_ENDPOINT") or ""
    local realm_path = token_ep:gsub("^https?://[^/]+", ""):gsub("/token$", "/logout")

    if not realm_path:find("/logout$") then
        ngx.log(ngx.ERR, "logout: cannot derive end_session path from KEYCLOAK_TOKEN_ENDPOINT='"
                         .. token_ep .. "' — redirecting home without terminating SSO session")
        return ngx.redirect(PUBLIC_URL .. "/")
    end

    local logout_url = PUBLIC_URL .. realm_path
                    .. "?post_logout_redirect_uri=" .. ngx.escape_uri(PUBLIC_URL .. "/")

    if enc_id_token then
        logout_url = logout_url .. "&id_token_hint=" .. ngx.escape_uri(enc_id_token)
    else
        -- Fallback: client_id is accepted by Keycloak 18+ when id_token_hint is absent
        logout_url = logout_url .. "&client_id=" .. ngx.escape_uri(os.getenv("KEYCLOAK_CLIENT_ID") or "")
    end

    return ngx.redirect(logout_url)
end

return _M
