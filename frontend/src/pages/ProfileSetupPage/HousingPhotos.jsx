import { useState } from "react";
import { Button } from "../../components/Button.jsx";
import { FormField } from "../../components/FormField/FormField.jsx";
import { maxHousingPhotos } from "../MyProfile/profileApi.js";

const acceptedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export function HousingPhotos({ hasSavedPhotos })
{
  const [selectedPhotos, setSelectedPhotos] = useState([]);
  const [error, setError] = useState("");
  let label = "Housing photos (optional)";
  let note = "Select up to " + maxHousingPhotos + " photos.";

  if (hasSavedPhotos)
  {
    label = "Replace photos";
    note = "Saving 1–" + maxHousingPhotos + " new photos will replace all your saved housing photos.";
  }
  else if (hasSavedPhotos === false)
  {
    label = "Add photos";
  }

  function updateSelection(input, photos)
  {
    const selection = new DataTransfer();
    for (let i = 0; i < photos.length; i++)
    {
      selection.items.add(photos[i]);
    }
    input.files = selection.files;
    setSelectedPhotos(photos);
  }

  function choosePhotos(event)
  {
    const input = event.currentTarget;
    let message = "";
    if (selectedPhotos.length + input.files.length > maxHousingPhotos)
    {
      message = "Select up to " + maxHousingPhotos + " housing photos.";
    }

    const photos = selectedPhotos.slice();
    for (let i = 0; !message && i < input.files.length; i++)
    {
      const photo = input.files[i];
      if (!acceptedTypes.includes(photo.type))
      {
        message = "Choose JPEG, PNG, WebP or GIF images.";
        break;
      }
      photos.push(photo);
    }

    setError(message);
    if (message)
    {
      updateSelection(input, selectedPhotos);
    }
    else
    {
      updateSelection(input, photos);
    }
  }

  function removeSelectedPhoto(event, index)
  {
    const input = event.currentTarget.form.elements.namedItem("housingPhotos");
    const photos = selectedPhotos.slice();
    photos.splice(index, 1);
    updateSelection(input, photos);
    setError("");
  }

  return (
    <div className="sm:col-span-2">
      <FormField
        name="housingPhotos"
        label={label}
        type="file"
        accept={acceptedTypes.join(",")}
        multiple
        required={false}
        error={error}
        onChange={choosePhotos}
      />
      <p className="mt-1 text-sm text-foreground-secondary">
        {note}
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
