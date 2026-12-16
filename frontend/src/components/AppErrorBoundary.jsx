// @ts-check
import * as Sentry from '@sentry/react';
import ErrorFallback from './ErrorFallback';
import { isMonitoringEnabled } from '../monitoring/sentry';

/**
 * Catches render errors anywhere in the app, reports them to Sentry (when on) and shows
 * ErrorFallback with a link to the status page.
 * @param {{ children: import('react').ReactNode }} props
 */
export default function AppErrorBoundary({ children }) {
  return (
    <Sentry.ErrorBoundary fallback={({ resetError, eventId }) => <ErrorFallback resetError={resetError} eventId={eventId} reported={isMonitoringEnabled()} />}>
      {children}
    </Sentry.ErrorBoundary>
  );
}
