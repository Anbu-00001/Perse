// The popup's heading does not wrap: a longer first line ran past the popup's
// edge ("1 number doesn't match the label (1 patient risk); 1 needs manual
// verification.", first-use walk 2026-12-15). Up to this length it fits the popup.
export const HEADING_MAX = 50;
export const headingFits = (line) => String(line ?? '').length <= HEADING_MAX;

