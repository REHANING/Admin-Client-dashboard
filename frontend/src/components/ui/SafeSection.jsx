import { Component } from 'react';

/**
 * Error boundary around each page section. If unexpected CMS data makes one
 * section throw, only that section disappears; the rest of the page keeps working.
 */
export default class SafeSection extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error(`[SafeSection:${this.props.name || 'section'}]`, error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return import.meta.env.DEV ? (
        <div className="container-page my-6 rounded-xl border border-dashed border-red-300 bg-red-50 p-4 text-sm text-red-700">
          Section “{this.props.name}” failed to render (only visible in development). Check the console.
        </div>
      ) : null;
    }
    return this.props.children;
  }
}
