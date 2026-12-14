const storagePrefix = "l9adar.onboarding.";

export function clearDraft(section)
{
  window.sessionStorage.removeItem(storagePrefix + section);
}
