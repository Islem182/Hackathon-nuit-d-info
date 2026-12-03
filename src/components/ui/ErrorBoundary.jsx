import { Component } from 'react';
import Icon from './Icon';

export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('[ErrorBoundary]', error, info?.componentStack); }
  render() {
    if (this.state.error) {
      if (this.props.fallback) return typeof this.props.fallback === 'function' ? this.props.fallback(this.state.error) : this.props.fallback;
      return (
        <div className="state" role="alert">
          <div className="state__icon"><Icon name="alert" size={26} /></div>
          <h4>This part of the page failed to load</h4>
          <p className="small">{this.state.error.message}</p>
          <button className="btn btn--sm" onClick={() => this.setState({ error: null })}>Retry</button>
        </div>
      );
    }
    return this.props.children;
  }
}
