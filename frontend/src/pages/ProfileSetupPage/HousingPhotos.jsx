import { FormField } from "../../components/FormField/FormField.jsx";
import { maxHousingPhotos } from "../MyProfile/profileApi.js";

export function HousingPhotos({ hasPlace })
{
  if (!hasPlace)
  {
    return null;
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
      />
      <p id="housing-photos-note" className="mt-1 text-sm text-foreground-secondary">
        Select up to {maxHousingPhotos} photos. A new upload replaces the saved photos.
      </p>
    </div>
  );
}
