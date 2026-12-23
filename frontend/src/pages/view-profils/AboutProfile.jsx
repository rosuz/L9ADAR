

import { User } from "lucide-react";

export default function AboutProfile({ profile })
{
    return (
        <div>
            <div className="border border-line rounded-2xl p-5">
                <h2 className="flex items-center gap-3 text-lg font-semibold text-primary">
                    <User size={24}/>
                    About me
                </h2>

                <p className="mt-3 wrap-anywhere">
                    {profile.bio || "No biography available"}
                </p>
            </div>

            <div className="border border-line rounded-2xl p-5 mt-5">
                <h2 className="text-lg font-semibold text-primary">
                    Languages
                </h2>

                <div className="flex flex-wrap gap-3 mt-4">
                    {profile.languages.map((language, index) => (
                        <p key={index} className="bg-background-secondary rounded-full py-2 px-5">
                            {language}
                        </p>
                    ))}

                    {profile.languages.length === 0 && "Not specified"}
                </div>
            </div>
        </div>
    );
}