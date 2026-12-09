/** Empty space the size of an IconButton (14px icon + p-1.5), so an unavailable action keeps its column. */
export function ActionSlot() {
  return <span aria-hidden="true" className="inline-block w-[26px] h-[26px]" />
}
