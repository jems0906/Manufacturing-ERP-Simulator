import React from 'react';

export class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Unexpected render error'
    };
  }

  componentDidCatch(error) {
    console.error('Dashboard render failed:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="loading-state">
          <div className="empty-state-card">
            <strong>The dashboard hit a runtime error.</strong>
            <p>{this.state.message}</p>
            <button type="button" className="primary-button" onClick={() => window.location.reload()}>
              Reload app
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
