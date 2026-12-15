
import Conversation from "../features/message/components/Conversation";
import { getConversations, getMessages, getUserconect } from "../features/message/api";

import { useState, useEffect, useRef } from "react";
import { Send } from "lucide-react";
import { socket } from "../features/message/socket";

import { useLocation } from "react-router-dom";



export default function Messages()
{
    const location = useLocation();
    const selectedUser = location.state?.user;
    const selectedRef = useRef(null);
    
    const [selectElement, setSelectelemt] = useState( selectedUser ? selectedUser.id : null);
    
    const [conversations, setConversation] = useState([]);
    const [messages, setMessages] = useState([]);
    const [useConnect, setUserconnect] = useState(null);
    const [textmsg, setTextmsg] = useState("");
    const [onlineUsers, setOnlineUsers] = useState([]);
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


    function connectSocket()
    {
        const token = localStorage.getItem("token");

        if(!token)
            return;

        socket.auth = { token: token};

        socket.connect();
    }

    useEffect(() => {

            socket.on("connect", () => {
                console.log("Socket connected:", socket.id);
            });
        
            socket.on("connect_error", (error) => {
                console.log("Socket error:", error.message);
            });

            socket.on("message_sent", handleMessage);
            socket.on("receive_message", handleMessage);


            socket.on("online_users", (users) => {
                setOnlineUsers(users);
            });
            
            socket.on("user_status", (data) => {
                setOnlineUsers((previous) => {
                    if (data.online)
                        return [...new Set([...previous, data.userId])];
                
                    return previous.filter((id) => id !== data.userId);
                });
            });

            connectSocket();
        
            return () => {
                socket.off("connect");
                socket.off("connect_error");

                socket.off("message_sent", handleMessage);
                socket.off("receive_message", handleMessage);

                socket.off("online_users");
                socket.off("user_status");
                socket.off("disconnect");

                socket.disconnect();
            };
        
        }, []);
        
        // confermation de retour bacj hand pour message envoyer 

        function checkSendmessage(response)
        {
            if(response.ok)
            {
                console.log("Message sent successfully");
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
        <div className="flex flex-1 w-full max-w-7xl mx-auto">    
            <div className="w-[38%] bg-accent/10 border-border border-r p-6">
                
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
            <div className="flex-1 flex flex-col">
               <div className="flex items-center gap-3 p-4 border-b border-border bg-surface">
                    <img src={Chatselect.user.avatar} alt={Chatselect.user.name} 
                            className="w-12 h-12 rounded-full object-cover"/>

                    <div>
                        <h2 className="font-semibold"> 
                            {Chatselect.user.name}
                        </h2>
                        <p className="text-sm text-muted">
                            {onlineUsers.includes(Chatselect.user.id) ? "Active now" : "Offline"}
                        </p>
                    </div>
               </div> 
               
               <div className="flex-1 flex flex-col gap-4 p-6 overflow-y-auto">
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
                            className="flex-1 rounded-lg bg-accent/10 p-3"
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