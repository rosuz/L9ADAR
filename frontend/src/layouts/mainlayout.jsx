import { Header } from "../components/Header";
import Footer from "../components/Foter";

export default function Mainlayout({ children })
{
    return (
        <div className="flex min-h-screen flex-col">
            <Header/>

            <main className="flex-1 flex flex-col">
                {children}
            </main>

            <Footer/>
        </div>
    );
}