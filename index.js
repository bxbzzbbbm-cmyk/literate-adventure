const http = require("http");
const url = require("url");
const pino = require("pino");

const {
  default: makeWASocket,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason
} = require("@whiskeysockets/baileys");


const PORT = process.env.PORT || 5900;

let status = "Not connected";
let pairCode = "No code generated";
let number = "";


async function connectWhatsApp(phone) {

  const { state, saveCreds } =
    await useMultiFileAuthState("./session");


  const { version } =
    await fetchLatestBaileysVersion();


  const sock = makeWASocket({

    version,
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false

  });


  sock.ev.on("creds.update", saveCreds);


  sock.ev.on("connection.update", async(update)=>{

    const { connection, lastDisconnect } = update;


    if(connection === "open"){

      status = "Connected to WhatsApp";

      console.log(
        "Connected device paired successfully"
      );

    }


    if(connection === "close"){

      status = "Not connected";

      const reason =
      lastDisconnect?.error?.output?.statusCode;


      if(reason !== DisconnectReason.loggedOut){

        connectWhatsApp(phone);

      }

    }

  });



  if(!state.creds.registered){

    setTimeout(async()=>{

      pairCode =
      await sock.requestPairingCode(phone);


      console.log(
        "PAIR CODE:",
        pairCode
      );


      status =
      "Pairing code generated";


    },3000);

  }

}



const server = http.createServer((req,res)=>{

const parsed =
url.parse(req.url,true);



if(parsed.pathname === "/"){

res.writeHead(200,{
"Content-Type":"text/html"
});


res.end(`

<html>
<body>

<h2>Baileys WhatsApp Pair Login</h2>

<input id="number"
placeholder="Enter WhatsApp number +countrycode">


<button onclick="pair()">
Generate Pairing Code
</button>


<h3>Pair Code:</h3>
<pre id="code"></pre>


<h3>Status:</h3>
<pre id="status"></pre>


<script>

async function pair(){

let n =
document.getElementById("number").value;


let r =
await fetch(
"/generate-pair?number="+n
);


document.getElementById("code")
.innerHTML =
await r.text();

}


setInterval(async()=>{

let r =
await fetch("/status");

let j =
await r.json();


document.getElementById("status")
.innerHTML =
JSON.stringify(j,null,2);


},2000);


</script>

</body>
</html>

`);

}



else if(parsed.pathname === "/generate-pair"){

number =
parsed.query.number;


if(!number){

res.end(
"Enter number with country code"
);

return;

}


connectWhatsApp(number);


setTimeout(()=>{

res.end(
"Pairing Code: " + pairCode
);

},4000);


}



else if(parsed.pathname === "/status"){

res.writeHead(200,{
"Content-Type":"application/json"
});


res.end(JSON.stringify({

status: status,
pairCode: pairCode,
number: number

},null,2));


}


else {

res.writeHead(404);
res.end("Not Found");

}


});


server.listen(PORT,()=>{

console.log(
`HTTP server running on port ${PORT}`
);

});
