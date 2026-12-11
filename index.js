export const name = 'brothforge-dsh-particles';
import {activateShell} from './dist/workshop-shell/activate.js';
export {inject} from './dist/workshop-shell/activate.js';

export function apply(ctx) {
  activateShell(ctx, '@brothforge/dsh-particles');
}
