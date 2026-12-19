"use client";

import { Component, type ReactNode } from "react";

interface QuietBoundaryProps {
  /** Told what went wrong, once, when the children throw. */
  onError: (error: unknown) => void;
  children: ReactNode;
}

/**
 * For enhancements the page can do without (the hero's 3D abacus, the Journey's motion): if they
 * throw while rendering or setting up, they render nothing and say so through `onError`, and the
 * rest of the page stays. Without it the error would reach the route's error boundary and replace
 * the whole page.
 */
export class QuietBoundary extends Component<QuietBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
