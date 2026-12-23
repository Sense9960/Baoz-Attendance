"use client";

import { Component, createRef, type ReactNode, useEffect } from "react";
import { APP_TEXT } from "@/lib/ui-text";
import { queueTabTitle } from "./meeting-logic";
import { MeetingQueuePanel } from "./MeetingQueuePanel";
import { MyPresencePanel } from "./MyPresencePanel";
import { useMeetingQueue } from "./useMeetingQueue";

// Moving a DOM node drops its focus (e.g. the boss typing a note when a request arrives);
// getSnapshotBeforeUpdate is the only hook that sees the focus before React reorders.
class KeepFocus extends Component<{ children: ReactNode }> {
  private readonly root = createRef<HTMLDivElement>();

  getSnapshotBeforeUpdate(): HTMLElement | null {
    const active = document.activeElement;
    return active instanceof HTMLElement && this.root.current?.contains(active) ? active : null;
  }

  componentDidUpdate(_props: unknown, _state: unknown, focused: HTMLElement | null) {
    if (focused?.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });
  }

  render() {
    return (
      <div ref={this.root} className="flex flex-col gap-5">
        {this.props.children}
      </div>
    );
  }
}

// The meeting queue sits above the status panel while someone waits, below it otherwise.
// Keyed siblings are reordered, not remounted, and DOM (reading/tab) order matches the screen.
export function BossPanels() {
  const queue = useMeetingQueue();
  const waiting = queue.items.length;

  useEffect(() => {
    document.title = queueTabTitle(waiting, APP_TEXT.name);
    return () => {
      document.title = APP_TEXT.name;
    };
  }, [waiting]);

  const queuePanel = <MeetingQueuePanel key="queue" queue={queue} />;
  const presencePanel = <MyPresencePanel key="presence" />;

  return <KeepFocus>{waiting > 0 ? [queuePanel, presencePanel] : [presencePanel, queuePanel]}</KeepFocus>;
}
