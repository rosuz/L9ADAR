import { useState } from "react";
import { Button } from "../../components/Button.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { maxHousingPhotos } from "../MyProfile/profileApi.js";

export function HousingPhotos()
{
  const [selectedPhotos, setSelectedPhotos] = useState([]);

  function removeSelectedPhoto(event, index)
  {
    const input = event.currentTarget.form.elements.namedItem("housingPhotos");
    const remaining = new DataTransfer();
    for (let i = 0; i < input.files.length; i++)
    {
      if (i !== index)
        remaining.items.add(input.files[i]);
    }
    input.files = remaining.files;
    setSelectedPhotos(Array.from(input.files));
  }

  return (
    <div className="sm:col-span-2">
      <FormField
        name="housingPhotos"
        label="Housing photos (optional)"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        required={false}
        onChange={(event) => setSelectedPhotos(Array.from(event.currentTarget.files))}
      />
      <p
        id="housing-photos-note"
        className="mt-1 text-sm text-foreground-secondary"
      >
        Select up to {maxHousingPhotos} photos. A new upload replaces the saved photos.
      </p>
      {selectedPhotos.length > 0 &&
        <ul className="mt-2 grid gap-1">
          {selectedPhotos.map((photo, index) => (
            <li
              key={index}
              className="flex items-center justify-between gap-3 text-sm"
            >
              <span className="min-w-0 wrap-anywhere">
                {photo.name}
              </span>
              <Button
                className="min-h-11 shrink-0 cursor-pointer px-2 font-semibold text-error underline focus-visible:outline-2 focus-visible:outline-primary"
                onClick={(event) => removeSelectedPhoto(event, index)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      }
    </div>
  );
}
