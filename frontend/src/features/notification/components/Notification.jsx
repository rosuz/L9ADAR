import { UserPlus, UserCheck, MessageCircle } from "lucide-react";



export default function Notification() {

    

    return (
        <div className="absolute right-0 top-full mt-3
                        w-[calc(100vw-2rem)] max-w-96 bg-surface border border-border 
                        rounded-2xl shadow-lg p-5 z-50">
            
            <div className="flex items-center justify-between gap-3">

                <h2 className="text-xl font-semibold text-forest">
                    Notifications
                </h2>

                <button
                    type="button"
                    className="text-sm font-medium text-accent
                               hover:underline cursor-pointer"
                >
                    Mark all as read
                </button>

            </div>
            <div className="flex items-center gap-3 mt-5">

                <button
                    type="button"
                    className="bg-forest text-white rounded-full
                               px-5 py-2 text-sm font-medium cursor-pointer"
                >
                    All
                </button>

                <button
                    type="button"
                    className="bg-accent/10 text-muted rounded-full
                               px-5 py-2 text-sm font-medium cursor-pointer"
                >
                    Unread
                </button>

            </div>
            <div className="border border-border mt-4"></div>

            <div className="flex items-start gap-3 py-4 border-b border-border">

                {/* Icon */}

                <div className="bg-accent/10 text-forest rounded-full p-3">
                    <UserPlus size={20}/>
                </div>

                {/* Content */}

                <div className="flex-1">

                    <h3 className="font-semibold text-foreground text-sm">
                        Invitation received
                    </h3>

                    <p className="text-sm text-muted mt-1">
                        Achraf sent you a connection request.
                    </p>

                    <p className="text-xs text-muted mt-2">
                        5 minutes ago
                    </p>

                </div>

                {/* Unread indicator */}

                <span className="size-2 rounded-full bg-accent mt-2">
                </span>

            </div>
            
            <div className="flex items-start gap-3 py-4 border-b border-border">

                <div className="bg-accent/10 text-forest rounded-full p-3">
                    <UserCheck size={20}/>
                </div>

                <div className="flex-1">
                    <h3 className="font-semibold text-sm">
                        Invitation accepted
                    </h3>

                    <p className="text-sm text-muted mt-1">
                        Yasmine accepted your invitation.
                    </p>

                    <p className="text-xs text-muted mt-2">
                        1 hour ago
                    </p>
                </div>

                <span className="size-2 rounded-full bg-accent mt-2"></span>

            </div>

            <div className="flex items-start gap-3 py-4 border-b border-border">

                <div className="bg-accent/10 text-forest rounded-full p-3">
                    <MessageCircle size={20}/>
                </div>

                <div className="flex-1">
                    <h3 className="font-semibold text-sm">
                        New message
                    </h3>

                    <p className="text-sm text-muted mt-1">
                        Mehdi sent you a message.
                    </p>

                    <p className="text-xs text-muted mt-2">
                        2 hours ago
                    </p>
                </div>

            </div>

            <div className="pt-4 text-center">
                <button
                    type="button"
                    className="w-full py-2 rounded-lg text-sm font-semibold
                               text-forest hover:bg-accent/10
                               transition-colors cursor-pointer"
                >
                    View all notifications
                </button>
            </div>

        </div>
    );
}