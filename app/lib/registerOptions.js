// Wording for the register form's "cloud setup" question, shared by the form and
// the server (which only accepts these answers). Change the wording here.
// `value` is what's saved in the Sheet and email; `text` is what visitors see.

export const CLOUD_SETUP = {
  label: 'How cloud-based is your practice?',
  placeholder: 'Choose one',
  options: [
    { value: 'Fully cloud-based', text: 'Fully: all our accounts and software are online (e.g. Xero, Bright)' },
    { value: 'Partly cloud-based', text: 'Partly: some online, some desktop software or paper' },
    { value: 'Not cloud-based', text: 'Not yet: mostly desktop software or paper' },
  ],
};

export const CLOUD_SETUP_VALUES = CLOUD_SETUP.options.map((option) => option.value);
