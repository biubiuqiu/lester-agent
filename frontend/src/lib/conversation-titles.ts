// A detail response can be delayed by loading its message history. Preserve a
// newer, confirmed title without discarding the rest of that response.
export class ConversationTitles {
  private sequence = 0;
  private latest = new Map<string, { order: number; title: string }>();

  beginRead() {
    const order = ++this.sequence;
    return <T extends { id: string; title: string }>(item: T): T => {
      const previous = this.latest.get(item.id);
      if (previous && previous.order > order) {
        return previous.title === item.title ? item : { ...item, title: previous.title };
      }
      this.latest.set(item.id, { order, title: item.title });
      return item;
    };
  }
}
