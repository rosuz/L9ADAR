import { ProfileAvatar } from "../../../components/ProfileAvatar.jsx";

export default function Conversation({conversation})
{ 
    return(
        <div className="flex items-center gap-6 rounded-xl p-3 mt-4">
            <ProfileAvatar photo={conversation.user.avatar} className="size-12" />
                
            <div className="flex-1 min-w-0">
                <p className="font-semibold">
                    {conversation.user.name}
                </p>
                <p className="text-sm truncate">
                    {conversation.lastMessage.content}
                </p>
            </div>
            <span className="text-xs">
                { new Date(conversation.lastMessage.createdAt)
                            .toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit"
                })}
            </span>
        </div>
    );
}
