import { Component, type ContextType, type ErrorInfo, type ReactNode } from "react";
import { ContentContext } from "@/useContent.ts";

// Wraps each section, so a render error takes that section down rather than
// the page. Re-rendering would throw again, so the fallback offers a reload.
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  static override contextType = ContentContext;
  declare context: ContextType<typeof ContentContext>;
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("ErrorBoundary caught:", error, info.componentStack);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    const { broken } = this.context.words;
    return (
      <div className="container error-fallback" role="alert">
        <p>{broken.text}</p>
        <button type="button" className="button button--quiet button--compact" onClick={() => window.location.reload()}>
          {broken.reload}
        </button>
      </div>
    );
  }
}
