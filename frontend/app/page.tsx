export default function LandingPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-3">Store Locator</h1>
      <p className="text-gray-500 dark:text-gray-400 mb-8 max-w-md">
        Browse store locations, addresses, and opening hours.
      </p>
      <a
        href="/stores"
        className="bg-gray-900 dark:bg-white text-white dark:text-gray-900 px-6 py-3 rounded-lg hover:bg-gray-700 dark:hover:bg-gray-100 transition-colors font-medium"
      >
        View stores
      </a>
    </div>
  );
}
