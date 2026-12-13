


async function getRoommates()
{
    const reponse = await fetch("http://localhost:8000/api/rommates");
    
    const data = await reponse.json();

    console.log(data);
}


async function recuperedata()
{
    const datarecp = fetch("http://localhost:7878/api/message");

    const datasave = (await datarecp).json();

    console.log(datasave);
}

fectch("URL")
{
    methode: "POST",
    
    headers :{
        "content type" : "application/json"
    }

    body: JSON.stringify({
        received: 1,
        text: "Hello "
    })
}
