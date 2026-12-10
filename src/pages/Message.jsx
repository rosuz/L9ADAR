
import Conversation from "../features/message/components/Conversation";
import { conversations } from "../features/message/Mockdata";

import { useState } from "react";
import { Send, Target } from "lucide-react";




export default function Messages()
{
    const [selectElement, setSelectelemt] = useState(1);

    const Chatselect = conversations.find((element) => {
        return element.id === selectElement;
    })

    const [textmsg, setTextmsg] = useState(""); 

    return(
        <div className="flex flex-1 w-full max-w-7xl mx-auto">    
            <div className="w-[38%] bg-accent/10 border-border border-r p-6">
                
                <h1 className="text-2xl font-bold text-foreground">
                    Message
                </h1>
                <input type="text" placeholder="search conversations..."
                    className="mt-4 w-full border border-border rounded-lg p-3"/>
                
                <div>
                    {conversations.map((element) => {
                        return (
                            <div key={element.id}
                                    onClick={() => setSelectelemt(element.id)}
                                    className={selectElement === element.id
                                        ? "bg-forest text-white rounded-xl" : "text-foreground"
                                    }>
                                        <Conversation conversation={element}/>
                            </div>
                        );
                    })}
                </div>
            
            </div>

            <div className="flex-1 flex flex-col">
               <div className="flex items-center gap-3 p-4 border-b border-border bg-surface">
                    <img src={Chatselect.avatar} alt={Chatselect.name} 
                            className="w-12 h-12 rounded-full object-cover"/>

                    <div>
                        <h2 className="font-semibold"> 
                            {Chatselect.name}
                        </h2>
                        <p className="text-sm text-muted">Active now</p>
                    </div>
               </div> 
               
               <div className="flex-1 flex flex-col gap-4 p-6 overflow-y-auto">
                    {Chatselect.messages.map((message) => {
                        return(
                            <p key={message.id}
                                className={message.isMine ? 
                                    "self-end bg-forest/90 text-white p-3 rounded-xl max-w-[80%]"
                                    : "self-start bg-accent/20 rounded-xl p-3 max-w-[80%]"
                                }>
                                    {message.text}
                            </p>
                        );  
                    })}
                </div>
                
                <form className="flex gap-3 p-4 border-t border-border bg-surface">
                    <input type="text" placeholder="Write a message..." 
                            className="flex-1 rounded-lg bg-accent/10 p-3"
                            value={textmsg}
                            onChange={(event) => setTextmsg(event.target.value)}/>
                    
                    <button type="submit" className="bg-forest text-white rounded-lg p-3 cursor-pointer">
                        <Send size={20}/>
                    </button>
                </form>
            
            </div>
        </div>
    );

}