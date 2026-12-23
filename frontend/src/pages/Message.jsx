
import Conversation from "./Message/Conversation.jsx";
import { ProfileAvatar } from "../components/ProfileAvatar.jsx";
import { getConversations, getMessages, getUserconect } from "./Message/messageApi.js";

import { useState, useEffect, useRef } from "react";
import { Send } from "lucide-react";
import { socket } from "./Message/socket.js";

import { useLocation } from "react-router-dom";



export default function Messages({ onlineUsers })
{
    const location = useLocation();
    const selectedUser = location.state?.user;
    const selectedRef = useRef(null);
    
    const [selectElement, setSelectelemt] = useState( selectedUser ? selectedUser.id : null);
    
    const [conversations, setConversation] = useState([]);
    const [messages, setMessages] = useState([]);
    const [useConnect, setUserconnect] = useState(null);
    const [textmsg, setTextmsg] = useState("");
    
    const [search, setSearch] = useState("");


    async function loadConversations()
    {
        const data = await getConversations();
        setConversation(data);
    }

    async function loadUserconect()
    {
        const data = await getUserconect();
        setUserconnect(data);
    }

    useEffect(() => {loadConversations(); loadUserconect()}, []);

    const Chatselect = conversations.find((element) => {
        return element.user.id === selectElement;
    }) || (selectedUser && selectedUser.id === selectElement ? { user: selectedUser } : null);

    const filteredConversations = conversations.filter((element) => {
        return element.user.name.toLowerCase()
            .includes(search.trim().toLowerCase());
    });

    async function loadMessages()
    {
        const data = await getMessages(selectElement);
        if (selectedRef.current === selectElement)
        {
            setMessages((previous) => {
                const newMessages = previous.filter((msg) => {
                    return !data.some((item) => item.id === msg.id);
                });

                return [...data, ...newMessages];
            });
        }
    }

    useEffect(() => {

        selectedRef.current = selectElement;

        setMessages([]);

        if (selectElement)
            loadMessages();

    }, [selectElement]);


    useEffect(() => {

            socket.on("message_sent", handleMessage);
            socket.on("receive_message", handleMessage);

            return () => {
                socket.off("message_sent", handleMessage);
                socket.off("receive_message", handleMessage);
            };
        
        }, []);
        
        // confermation de retour back hand pour message envoyer 

        function checkSendmessage(response)
        {
            if(response.ok)
            {
                setTextmsg("");
            }
            else
                console.log(response.error);
        }

        // envoyer message 
        function sendMessage(event)
        {
            event.preventDefault();

            if(!textmsg.trim() || !selectElement)
                    return;
            if(!socket.connected)
            {
                console.log("Socket not connected");
                return;
            }
            socket.emit("send_message", {
                receiverId: selectElement,
                content: textmsg.trim()
            }, checkSendmessage);
        }

        function handleMessage(message)
        {
            if(message.senderId === selectedRef.current ||
                message.receiverId === selectedRef.current)
            {
                setMessages((previous) => {
                    if (previous.some((msg) => msg.id === message.id))
                        return previous;
                    return[...previous, message];
                })
            }

            loadConversations();
        }


    return(
<<<<<<< Updated upstream
        <div className="flex flex-1 w-full max-w-7xl mx-auto">    
            <div className="w-[38%] bg-accent/10 border-border border-r p-6">
=======
        <div className="flex min-w-0 flex-1 w-full max-w-7xl mx-auto flex-col md:flex-row">
            <div className="w-full max-h-[30dvh] overflow-y-auto bg-background-secondary border-line border-r p-6 md:max-h-[calc(100dvh-8rem)] md:min-h-0 md:w-[38%]">
>>>>>>> Stashed changes
                
                <h1 className="text-2xl font-bold text-foreground">
                    Message
                </h1>
                <input type="text" placeholder="search conversations..."
                    className="mt-4 w-full border border-border rounded-lg p-3"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}/>
                
                <div>
                    {filteredConversations.length === 0 && (
                        <p className="text-sm text-muted text-center mt-6">
                            No conversation found
                        </p>
                    )}
                    {filteredConversations.map((element) => {
                        return (
                            <div key={element.user.id}
                                    onClick={() => setSelectelemt(element.user.id)}
                                    className={selectElement === element.user.id
                                        ? "bg-forest text-white rounded-xl" : "text-foreground"
                                    }>
                                        <Conversation conversation={element}/>
                            </div>
                        );
                    })}
                </div>
            
            </div>


            { Chatselect ? (
<<<<<<< Updated upstream
            <div className="flex-1 flex flex-col">
               <div className="flex items-center gap-3 p-4 border-b border-border bg-surface">
                    
=======
            <div className="flex min-w-0 min-h-0 h-[60dvh] flex-1 flex-col md:h-[calc(100dvh-8rem)]">
               <div className="flex min-w-0 items-center gap-3 p-4 border-b border-line bg-background">

>>>>>>> Stashed changes
                    <div className="relative">
                        <ProfileAvatar photo={Chatselect.user.avatar} className="size-12 rounded-full" />
                        {onlineUsers.includes(Chatselect.user.id) && (
                            <div className="absolute bottom-0 right-0 size-3 bg-green-500 rounded-full border-2 border-white">
                            </div>
                        )}
                    </div>

                    <div className="min-w-0">
                        <h2 className="font-semibold truncate">
                            {Chatselect.user.name}
                        </h2>
                        <p className="text-sm text-muted">
                            {onlineUsers.includes(Chatselect.user.id) ? "Active now" : "Offline"}
                        </p>
                    </div>
               </div> 
               
               <div className="min-h-0 flex-1 flex flex-col gap-4 p-6 overflow-y-auto">
                    {messages.map((message) => {
                        return(
                            <p key={message.id}
                                className={message.senderId === useConnect?.id ? 
                                    "self-end bg-forest/90 text-white p-3 rounded-xl max-w-[70%] wrap-word-break"
                                    : "self-start bg-accent/20 rounded-xl p-3 max-w-[70%] wrap-word-break"
                                }>
                                    {message.content}
                            </p>
                        );  
                    })}
                </div>
                
                <form onSubmit={sendMessage} 
                    className="flex gap-3 p-4 border-t border-border bg-surface">
                    <input type="text" placeholder="Write a message..." 
<<<<<<< Updated upstream
                            className="flex-1 rounded-lg bg-accent/10 p-3"
=======
                            className="min-w-0 flex-1 rounded-lg bg-background-secondary p-3"
>>>>>>> Stashed changes
                            value={textmsg}
                            onChange={(event) => setTextmsg(event.target.value)}/>
                    
                    <button type="submit" className="bg-forest text-white rounded-lg p-3 cursor-pointer">
                        <Send size={20}/>
                    </button>
                </form>
            
            </div> ) : (
                <div className="flex-1 flex items-center justify-center">
                    <p className="text-muted">
                        Select a conversation
                    </p>
                </div>
            )}
        </div>
    );

}
