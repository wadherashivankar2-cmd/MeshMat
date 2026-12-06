"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";

interface Props {
  children: React.ReactNode;
  errorText: string;
  backLabel: string;
  onBack: () => void;
}

interface State {
  hasError: boolean;
}

export class TopicBrowserErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          data-testid="faq-topics-error-boundary"
          className="p-4 rounded-xl bg-surface border border-rose-500/30 space-y-3 text-center"
        >
          <div className="mx-auto w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          </div>
          <p className="text-xs font-bold text-foreground">{this.props.errorText}</p>
          <button
            type="button"
            data-testid="faq-topics-error-back"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onBack();
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-slate-950 text-xs font-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {this.props.backLabel}
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
