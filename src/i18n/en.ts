import type { Message } from '../core/i18n';

/**
 * English app text: the source for every translation. Keys name where the text appears.
 * Screens move their text here one at a time; text not yet here is still written in the screen.
 */
export const en = {
  'tabs.today': 'Today',
  'tabs.notebook': 'Notebook',
  'tabs.checklists': 'Checklists',
  'tabs.setup': 'Setup',
  'setup.language': 'App language',
  'setup.language.auto': "Phone's language ({language})",
  'setup.language.help': 'Bird names follow the name languages below. eBird import files are always in English.',
  'setup.language.improve': 'Spot a wrong or clumsy translation? Tell us at {email}.'
} satisfies Record<string, Message>;

export type MessageKey = keyof typeof en;
