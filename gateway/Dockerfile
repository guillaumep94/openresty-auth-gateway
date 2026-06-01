FROM openresty/openresty:1.21.4.3-alpine

RUN apk add --no-cache curl ca-certificates perl

RUN opm get zmartzone/lua-resty-openidc && \
    opm get ledgetech/lua-resty-http && \
    opm get cdbattags/lua-resty-jwt && \
    opm get bungle/lua-resty-session=3.8 && \
    opm get openresty/lua-resty-string

COPY nginx.conf /usr/local/openresty/nginx/conf/nginx.conf
COPY lua/ /usr/local/openresty/nginx/lua/

RUN mkdir -p /var/log/nginx /tmp/nginx && \
    chown -R nobody:nobody /var/log/nginx /tmp/nginx /usr/local/openresty/nginx/

EXPOSE 8080

CMD ["/usr/local/openresty/bin/openresty", "-g", "daemon off;"]
