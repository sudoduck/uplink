const scanBtn = document.getElementById("scanBtn");
const pauseBtn = document.getElementById("pauseBtn");
const clearBtn = document.getElementById("clearBtn");
const urlInput = document.getElementById("urlInput");
const timeoutInput = document.getElementById("timeoutInput");
const retryInput = document.getElementById("retryInput");
const progressBar = document.getElementById("progressBar");
const scanCounter = document.getElementById("scanCounter");
const resultsTableBody = document.querySelector("#resultsTable tbody");
const exportCSVBtn = document.getElementById("exportCSV");
const copyResultsBtn = document.getElementById("copyResults");
const searchInput = document.getElementById("searchInput");

let scanResults = [];
let paused = false;
let stopScan = false;

scanBtn.addEventListener("click", async () => {
    scanBtn.disabled = true; paused = false; stopScan = false;
    resultsTableBody.innerHTML = "";
    scanResults = [];

    let urls = urlInput.value.split("\n").map(u => u.trim()).filter(u => u);
    urls = [...new Set(urls)].map(u => u.startsWith("http") ? u : "https://" + u);

    const timeout = parseInt(timeoutInput.value) || 8000;
    const retries = parseInt(retryInput.value) || 1;

    let completed = 0;

    for (const url of urls) {
        while(paused) await new Promise(r => setTimeout(r,100));
        if(stopScan) break;

        await checkURL(url, timeout, retries);
        completed++;
        const percent = Math.round((completed / urls.length) * 100);
        progressBar.style.width = percent + "%";
        scanCounter.textContent = `Scanning ${completed} / ${urls.length} (${percent}%)`;
    }

    scanCounter.textContent = stopScan ? "Scan Paused / Stopped" : `Scan Complete — ${urls.length} URLs`;
    scanBtn.disabled = false;
});

pauseBtn.addEventListener("click", () => paused = !paused);

clearBtn.addEventListener("click", () => {
    resultsTableBody.innerHTML = "";
    scanResults = [];
    progressBar.style.width = "0%";
    scanCounter.textContent = "";
    urlInput.value = "";
});

async function checkURL(url, timeout, retries){
    let status="Unknown", httpCode="-", attempts=0;
    const startTime = performance.now();
    while(attempts<=retries){
        attempts++;
        try{
            const controller = new AbortController();
            const id = setTimeout(()=>controller.abort(), timeout);
            await fetch(url,{method:"HEAD",mode:"no-cors",signal:controller.signal});
            clearTimeout(id);
            status="Online"; httpCode=200;
            break;
        }catch(e){
            if(e.name==="AbortError") status="Timeout"; else status="Offline";
            if(attempts>retries) break;
        }
    }
    const elapsed = Math.round(performance.now() - startTime);
    const timestamp = new Date().toLocaleTimeString();
    const row = document.createElement("tr");
    let cls = status==="Online"?"ok":status==="Timeout"?"timeout":status==="Offline"?"fail":"blocked";
    row.innerHTML=`<td>${url}</td><td class="${cls}">${status}</td><td>${httpCode}</td><td>${elapsed}ms</td><td>${attempts-1}</td><td>${timestamp}</td>`;
    resultsTableBody.appendChild(row);
    scanResults.push({url,status,httpCode,elapsed,retries:attempts-1,timestamp});
    filterResults();
}

exportCSVBtn.addEventListener("click",()=>{
    if(scanResults.length===0)return;
    let csv="URL,Status,HTTP Code,Response Time,Retries,Timestamp\n";
    scanResults.forEach(r=>{csv+=`"${r.url}","${r.status}","${r.httpCode}","${r.elapsed}","${r.retries}","${r.timestamp}"\n`});
    const link=document.createElement("a");
    link.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    link.download = "uplink_scan_results.csv";
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
});

copyResultsBtn.addEventListener("click",()=>{
    if(scanResults.length===0)return;
    let text = scanResults.map(r=>`${r.url},${r.status},${r.httpCode},${r.elapsed}ms,${r.retries},${r.timestamp}`).join("\n");
    navigator.clipboard.writeText(text);
    alert("Results copied to clipboard!");
});

searchInput.addEventListener("input",filterResults);

function filterResults(){
    const query = searchInput.value.toLowerCase();
    [...resultsTableBody.rows].forEach(row=>{
        const url = row.cells[0].textContent.toLowerCase();
        row.style.display = url.includes(query) ? "" : "none";
    });
}

// Optional: table sorting (click header)
document.querySelectorAll("#resultsTable th").forEach(th=>{
    th.addEventListener("click",()=>{
        const col = th.dataset.sort;
        scanResults.sort((a,b)=>{
            if(col==="url"||col==="status") return a[col].localeCompare(b[col]);
            return a[col]-b[col];
        });
        resultsTableBody.innerHTML="";
        scanResults.forEach(r=>{
            const row=document.createElement("tr");
            let cls = r.status==="Online"?"ok":r.status==="Timeout"?"timeout":r.status==="Offline"?"fail":"blocked";
            row.innerHTML=`<td>${r.url}</td><td class="${cls}">${r.status}</td><td>${r.httpCode}</td><td>${r.elapsed}ms</td><td>${r.retries}</td><td>${r.timestamp}</td>`;
            resultsTableBody.appendChild(row);
        });
    });
});
