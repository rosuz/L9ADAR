

export default function Searchbar()
{
    return(
        <form className="flex flex-row gap-4">
            <label>City / UNiversity</label>
            <input type="text" />
            <label> Move-In </label>
            <input type="month" />
            <label> Budjet</label>
            <input type="number"/>
            <button className="bg-primary px-6 py-3 txt-white">Search</button>
        </form>
    );
}