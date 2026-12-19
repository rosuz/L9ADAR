import { FormField } from "../../components/FormField/FormField.jsx";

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
        accept="image/*"
        multiple
        required={false}
      />
      <p id="housing-photos-note" className="mt-1 text-sm text-foreground-secondary">
        You can save one housing photo.
      </p>
    </div>
  );
}
