import { Component, createRef, type ReactNode } from "react";

type Props = { children: ReactNode; view?: string };
type Snapshot = { container: HTMLElement; top: number } | null;

// Capture the actual scrolling container before React updates the Stats tree.
// This prevents synchronization-driven layout updates from resetting the view.
// The native scroll range still clamps when content is genuinely removed.
export class StatScrollBoundary extends Component<Props, Record<string, never>, Snapshot> {
  private root = createRef<HTMLDivElement>();

  getSnapshotBeforeUpdate(): Snapshot {
    const container = this.root.current?.closest<HTMLElement>(".content");
    return container ? {container, top: container.scrollTop} : null;
  }

  componentDidUpdate(_props: Props, _state: Record<string, never>, snapshot: Snapshot): void {
    if (!snapshot || !snapshot.container.isConnected) return;
    if (snapshot.container.scrollTop !== snapshot.top) {
      snapshot.container.scrollTop = snapshot.top;
    }
  }

  render() {
    return <div ref={this.root} className="stack stat-page" data-ui-scroll-view={this.props.view??"tokens"}>{this.props.children}</div>;
  }
}
