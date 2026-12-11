import "./App.css";

import Mainlayout from "./layouts/mainlayout";
import Searchpage from "./pages/Searchpage";
import Messages from "./pages/Message";
import Roommates from "./pages/Rommates";
import RoommateProfile from "./pages/RommateProfils";
import Admin from "./pages/Admin";
import { Route, Routes } from "react-router";

function App()
{
    return (
        <Mainlayout>
            <Routes>
                <Route path="/search" element={<Searchpage/>}/>
                <Route path="/rommates" element={<Roommates/>}/>
                <Route path="/rommates/:id" element={<RoommateProfile/>} />
                <Route path="/message" element={<Messages/>}/>
                <Route  path="/admin" element={<Admin/>}/>
            </Routes>
        </Mainlayout>
    );
}

export default App;