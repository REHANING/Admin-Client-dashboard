/**
 * LOCAL DEMO ONLY (route exists only when VITE_MONITORING_DEMO=true): throws while rendering,
 * to show that a browser crash is caught, reported to Sentry and answered with the error screen.
 */
export default function DemoCrashPage() {
  throw new Error('Demo: deliberate browser error to test error monitoring');
}
