import { UserPlus, UserCheck, MessageCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";


export default function Notification({
        friendInvitations,
        onAcceptFriend,
        onDeclineFriend,
        acceptedNotifications,
        messageNotifications,
        readNotifications,
        setReadNotifications,
        onClose
}) {

    const navigate = useNavigate();

    function openConversation(user)
    {
        navigate("/message", {
            state: { user: user }
        });
        onClose();
    }

    function markAsRead(id)
    {
        if (!readNotifications.includes(id))
        {
            setReadNotifications(previous => [...previous, id]);
        }
    }


    const invitationElements = [];

    for(let i = 0; i < friendInvitations.length; i++)
    {
        const invitation = friendInvitations[i];
        const id = "request-" + invitation.id;

        invitationElements.push(
            <div key={id}
                    onClick={() => markAsRead(id)}
                    className={`flex gap-3 p-3 border-b border-border cursor-pointer
                                ${readNotifications.includes(id)
                                    ? "bg-surface"
                                    : "bg-accent/15"}`}>
                
                
                <UserPlus size={20} className="text-forest shrink-0"/>
                
                <div>
                    <p className="text-sm">
                        {invitation.requester.name} sent you a friend request.
                    </p>

                    <div className="flex gap-2 mt-2">
                        <button onClick={() => onAcceptFriend(invitation.requesterId)}
                                className="bg-forest text-white px-3 py-1 rounded cursor-pointer">
                            Accept
                        </button>

                        <button onClick={() => onDeclineFriend(invitation.requesterId)}
                                className="border border-border px-3 py-1 rounded cursor-pointer">
                            Decline
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const acceptedElements = [];

    for (let i = 0; i < acceptedNotifications.length; i++)
    {
        const notification = acceptedNotifications[i];
        const id = "accepted-" + notification.id;

        acceptedElements.push(
            <button type="button"
                    onClick={() => markAsRead(id)}
                    className={`flex gap-3 p-3 w-full text-left cursor-pointer
                                ${readNotifications.includes(id)
                                    ? "bg-surface"
                                    : "bg-accent/15"}`}>
                <UserCheck size={20} className="text-forest"/>

                <p className="text-sm">
                    {notification.addressee.name} accepted your invitation.
                </p>

            </button>
        );
    }

    const messageElements = [];

    for (let i = 0; i < messageNotifications.length; i++)
    {
        const notification = messageNotifications[i];
        const id = "message-" + notification.lastMessage.id;

        messageElements.push(
            <button key={notification.user.id}
                    type="button"
                    onClick={() => { markAsRead(id); openConversation(notification.user)}}
                 className={`flex gap-3 p-3 w-full text-left
                            border-b border-border cursor-pointer
                            ${readNotifications.includes(id)
                                ? "bg-surface"
                                : "bg-accent/15"}`}>

                <MessageCircle size={20} className="text-forest shrink-0"/>

                <div>
                    <p className="text-sm font-semibold">
                        {notification.user.name}
                    </p>

                    <p className="text-sm text-muted">
                        {notification.unreadCount} unread message(s)
                    </p>
                </div>

            </button>
        );
    }
    

    const totalNotifications = friendInvitations.length + acceptedNotifications.length + messageNotifications.length;

    return (
<<<<<<< Updated upstream
        <div className="absolute right-0 top-full mt-3
                        w-[calc(100vw-2rem)] max-w-96 bg-surface border border-border 
=======
        <div className="fixed inset-x-4 top-28 md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-3
                        w-auto md:w-[calc(100vw-2rem)] md:max-w-96 bg-background border border-line
>>>>>>> Stashed changes
                        rounded-2xl shadow-lg p-5 z-50">
            
             <h2 className="text-xl font-semibold text-forest">
                Notifications ({totalNotifications})
            </h2>

            <div className="mt-4 border-t border-border mx-h80 overflow-y-auto">

                {invitationElements}

                {acceptedElements}

                {messageElements}

                {totalNotifications === 0 && (
                    <p className="text-sm text-muted py-4">
                        No notifications.
                    </p>
                )}

            </div>
        </div>
    );
}