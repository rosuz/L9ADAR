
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
    
    let initialId = null;
    if(selectedUser)
        initialId = selectedUser.id;
    const [selectElement, setSelectelemt] = useState(initialId);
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

    async function loadMessages()
    {
        const id = selectedRef.current;

        const data = await getMessages(id);

        if (selectedRef.current === id)
            setMessages(data);
    }

    function handleMessage(message)
    {
        if (selectedRef.current &&
            (message.senderId === selectedRef.current ||
            message.receiverId === selectedRef.current))
        {
            loadMessages();
        }
        loadConversations();
    }

    useEffect(() => {
        loadConversations();
        loadUserconect();
    }, []);

    let Chatselect = null;

    for (let i = 0; i < conversations.length; i++)
    {
        if (conversations[i].user.id === selectElement)
        {
            Chatselect = conversations[i];
            break;
        }
    }
    if (!Chatselect && selectedUser)
    {
        if (selectedUser.id === selectElement)
            Chatselect = { user: selectedUser };
    }

    const filteredConversations = [];

    for (let i = 0; i < conversations.length; i++)
    {
        const name = conversations[i].user.name.toLowerCase();
        const text = search.trim().toLowerCase();

        if (name.includes(text))
            filteredConversations.push(conversations[i]);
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

        function checkSendmessage(response)
        {
            if(response.ok)
            {
                setTextmsg("");
            }
            else
                console.error(response.error);
        }

        function sendMessage(event)
        {
            event.preventDefault();

            if(!textmsg.trim() || !selectElement)
                    return;
            if(!socket.connected)
            {
                console.error("Socket not connected");
                return;
            }
            socket.emit("send_message", {
                receiverId: selectElement,
                content: textmsg.trim()
            }, checkSendmessage);
        }


    return(
        <div className="flex min-w-0 flex-1 w-full max-w-7xl mx-auto flex-col md:flex-row">
            <div className="w-full max-h-[30dvh] overflow-y-auto bg-background-secondary border-line border-r p-6 md:max-h-[calc(100dvh-8rem)] md:min-h-0 md:w-[38%]">
                
                <h1 className="text-2xl font-bold text-foreground">
                    Message
                </h1>
                <input type="text" placeholder="search conversations..."
                    className="mt-4 w-full border border-line rounded-lg p-3"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}/>
                
                <div>
                    {filteredConversations.length === 0 && (
                        <p className="text-sm text-foreground-secondary text-center mt-6">
                            No conversation found
                        </p>
                    )}
                    {filteredConversations.map((element) => {
                        return (
                            <div key={element.user.id}
                                    onClick={() => setSelectelemt(element.user.id)}
                                    className={selectElement === element.user.id
                                        ? "bg-primary text-background rounded-xl" : "text-foreground"
                                    }>
                                        <Conversation conversation={element}/>
                            </div>
                        );
                    })}
                </div>
            
            </div>


            { Chatselect ? (
            <div className="flex min-w-0 min-h-0 h-[60dvh] flex-1 flex-col md:h-[calc(100dvh-8rem)]">
               <div className="flex min-w-0 items-center gap-3 p-4 border-b border-line bg-background">

                    <div className="relative">
                        <ProfileAvatar photo={Chatselect.user.avatar} className="size-12 rounded-full" />
                        {onlineUsers.includes(Chatselect.user.id) && (
                            <div className="absolute bottom-0 right-0 size-3 bg-green-500 rounded-full border-2 border-background">
                            </div>
                        )}
                    </div>

                    <div className="min-w-0">
                        <h2 className="font-semibold truncate">
                            {Chatselect.user.name}
                        </h2>
                        <p className="text-sm text-foreground-secondary">
                            {onlineUsers.includes(Chatselect.user.id) ? "Active now" : "Offline"}
                        </p>
                    </div>
               </div> 
               
               <div className="min-h-0 flex-1 flex flex-col gap-4 p-6 overflow-y-auto">
                    {messages.map((message) => {
                        return(
                            <p key={message.id}
                                className={message.senderId === useConnect?.id ? 
                                    "self-end bg-primary text-background p-3 rounded-xl max-w-[70%] wrap-anywhere"
                                    : "self-start bg-accent rounded-xl p-3 max-w-[70%] wrap-anywhere"
                                }>
                                    {message.content}
                            </p>
                        );  
                    })}
                </div>
                
                <form onSubmit={sendMessage} 
                    className="flex gap-3 p-4 border-t border-line bg-background">
                    <input type="text" placeholder="Write a message..." 
                            className="min-w-0 flex-1 rounded-lg bg-background-secondary p-3"
                            value={textmsg}
                            onChange={(event) => setTextmsg(event.target.value)}/>
                    
                    <button type="submit" className="bg-primary text-background rounded-lg p-3 cursor-pointer">
                        <Send size={20}/>
                    </button>
                </form>
            
            </div> ) : (
                <div className="hidden flex-1 items-center justify-center md:flex">
                    <p className="text-foreground-secondary">
                        Select a conversation
                    </p>
                </div>
            )}
        </div>
    );

}
