const profileLanguages = ["Darija", "French", "English", "Amazigh", "Arabic", "Spanish"];

export function ProfileLanguages({ editing, languages, onChange })
{
  function changeLanguage(language, checked)
  {
    let nextLanguages;
    if (checked)
      nextLanguages = [...languages, language];
    else
    {
      nextLanguages = [];
      for (let i = 0; i < languages.length; i++)
      {
        const selected = languages[i];
        if (selected !== language)
          nextLanguages.push(selected);
      }
    }
    onChange(nextLanguages);
  }

  let languagesContent;
  if (editing)
  {
    languagesContent = (
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm leading-tight font-semibold">
          Languages
        </legend>
        <div className="grid min-h-12 grid-cols-3 content-center gap-x-3.5 max-sm:flex max-sm:flex-wrap">
          {profileLanguages.map((language) => (
            <label
              key={language}
              className="inline-flex min-h-6 cursor-pointer items-center gap-1.5 text-sm max-sm:min-h-11"
            >
              <input
                className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-primary"
                type="checkbox"
                checked={languages.includes(language)}
                onChange={(event) => changeLanguage(language, event.target.checked)}
              />
              {language}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  else
  {
    let languageList;
    if (languages.length)
    {
      languageList = (
        <ul className="mt-2.5 flex gap-1.5">
          {languages.map((language) => (
            <li
              className="rounded-2xl bg-background-secondary px-2 py-1 text-xs font-semibold text-primary"
              key={language}
            >
              {language}
            </li>
          ))}
        </ul>
      );
    }
    else
    {
      languageList = (
        <p className="mt-1.5 leading-normal text-foreground-secondary">
          No languages added
        </p>
      );
    }
    languagesContent = (
      <>
        <h3 className="text-lg leading-tight font-bold">
          Languages
        </h3>
        {languageList}
      </>
    );
  }

  return (
    <div className="mt-3">
      {languagesContent}
    </div>
  );
}
