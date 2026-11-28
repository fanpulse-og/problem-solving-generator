import type { KeyboardEvent } from 'react';

/**
 * Arrow keys in a row of role="radio" buttons, as screen-reader users expect:
 * move to the next or previous choice and pick it. Put on the radiogroup element;
 * give the chosen button tabIndex 0 and the others -1, so Tab enters and leaves the group in one step.
 */
export function radioKeys(e: KeyboardEvent<HTMLElement>) {
  const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
  if (!step) return;
  const radios = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)')];
  const at = radios.indexOf(document.activeElement as HTMLButtonElement);
  if (at < 0) return;
  e.preventDefault();
  const next = radios[(at + step + radios.length) % radios.length];
  next.focus();
  next.click();
}

/** Props for one button of a radio group: chosen or not, and in the tab order only when chosen. */
export const radio = (checked: boolean) => ({ role: 'radio' as const, 'aria-checked': checked, tabIndex: checked ? 0 : -1, className: checked ? 'on' : '' });
