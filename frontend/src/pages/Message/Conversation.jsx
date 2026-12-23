import { ProfileAvatar } from "../../components/ProfileAvatar.jsx";

export default function Conversation({conversation})
{ 
    return(
        <div className="flex min-w-0 items-center gap-6 rounded-xl p-3 mt-4">
            <ProfileAvatar photo={conversation.user.avatar} className="size-12" />
                
            <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">
                    {conversation.user.name}
                </p>
                <p className="text-sm truncate">
                    {conversation.lastMessage.content}
                </p>
            </div>
            <span className="shrink-0 text-xs">
                { new Date(conversation.lastMessage.createdAt)
                            .toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit"
                })}
            </span>
        </div>
    );
}
