export const TUTORIAL_STEPS = [1, 2, 3, 4] as const;
export type TutorialStep = (typeof TUTORIAL_STEPS)[number];

/**
 * Screenshot of each export step, relative to the site root (served from public/).
 * Take them on your own account, crop out any personal data, save them as
 * public/tutorial/step-N.webp and list them here, e.g. { 1: 'tutorial/step-1.webp' }.
 * Their alt texts are tutorial.imageAltN in the i18n files.
 */
export const TUTORIAL_IMAGES: Partial<Record<TutorialStep, string>> = {};
