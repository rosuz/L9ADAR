import {
    SlidersHorizontal, Sparkle, Users,
    House, Cigarette, DoorOpen, PawPrint
} from "lucide-react";

export default function LivingPreferences({ preferences })
{
    return (
        <div className="border border-line rounded-2xl p-5">

            <h2 className="flex items-center gap-3 text-lg font-semibold text-primary">
                <SlidersHorizontal size={24}/>
                Living preferences
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">

                <div className="flex flex-col items-center gap-2">
                    <Sparkle className="size-6 text-primary"/>
                    <p>Cleanliness</p>
                    <p className="bg-background-secondary rounded-full px-3 py-2 text-sm font-semibold text-center w-full">
                        {preferences.cleanliness || "Not specified"}
                    </p>
                </div>

                <div className="flex flex-col items-center gap-2">
                    <Users className="size-6 text-primary"/>
                    <p>Sociability</p>
                    <p className="bg-background-secondary rounded-full px-3 py-2 text-sm font-semibold text-center w-full">
                        {preferences.sociability || "Not specified"}
                    </p>
                </div>

                <div className="flex flex-col items-center gap-2">
                    <House className="size-6 text-primary"/>
                    <p>Atmosphere</p>
                    <p className="bg-background-secondary rounded-full px-3 py-2 text-sm font-semibold text-center w-full">
                        {preferences.atmosphere || "Not specified"}
                    </p>
                </div>

                <div className="flex flex-col items-center gap-2">
                    <Cigarette className="size-6 text-primary"/>
                    <p>Smoking</p>
                    <p className="bg-background-secondary rounded-full px-3 py-2 text-sm font-semibold text-center w-full">
                        {preferences.smoking || "Not specified"}
                    </p>
                </div>

                <div className="flex flex-col items-center gap-2">
                    <DoorOpen className="size-6 text-primary"/>
                    <p>Guests</p>
                    <p className="bg-background-secondary rounded-full px-3 py-2 text-sm font-semibold text-center w-full">
                        {preferences.guests || "Not specified"}
                    </p>
                </div>

                <div className="flex flex-col items-center gap-2">
                    <PawPrint className="size-6 text-primary"/>
                    <p>Pets</p>
                    <p className="bg-background-secondary rounded-full px-3 py-2 text-sm font-semibold text-center w-full">
                        {preferences.pets || "Not specified"}
                    </p>
                </div>

            </div>
        </div>
    );
}