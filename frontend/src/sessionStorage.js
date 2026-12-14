const storagePrefix = "l9adar.onboarding.";

export function readDraft(section)
{
  try
  {
    const value = window.sessionStorage.getItem(storagePrefix + section);
    return JSON.parse(value) ?? {};
  }
  catch
  {
    return {};
  }
}

export function saveDraft(section, values)
{
  window.sessionStorage.setItem(storagePrefix + section, JSON.stringify(values));
}

export function clearDraft(section)
{
  window.sessionStorage.removeItem(storagePrefix + section);
}
