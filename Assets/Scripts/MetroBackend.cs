using System;
using System.Collections;
using System.Collections.Generic;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;

// Scores are optional. Each finished run has an idempotent event ID for safe retries.
public sealed class MetroBackend : MonoBehaviour
{
    [Serializable] public sealed class Entry { public string id; public int metres, coins, difficulty; }
    [Serializable] public sealed class Pending { public List<Entry> runs = new List<Entry>(); }
    [Serializable] public sealed class Board { public int[] scores; public int mine; }
    const string Key = "MetroDash.v2.";
    string endpoint, guest;
    Pending queue;
    Board board;
    bool busy;
    public void Initialize(string url)
    {
        endpoint = (url ?? "").Trim().TrimEnd('/');
#if !UNITY_EDITOR && !DEVELOPMENT_BUILD
        if(endpoint.StartsWith("http://", StringComparison.OrdinalIgnoreCase)) endpoint = "";
#endif
        if(string.IsNullOrEmpty(endpoint)) return;
        if(!Uri.TryCreate(endpoint,UriKind.Absolute,out var uri) ||
           (uri.Scheme != Uri.UriSchemeHttps && !(uri.IsLoopback && uri.Scheme == Uri.UriSchemeHttp)))
        { Debug.LogWarning("Use HTTPS or a loopback URL for Metro Dash."); endpoint=""; return; }
        guest = PlayerPrefs.GetString(Key+"guest","");
        if(guest.Length!=64)
        {
            var bytes = new byte[32];
            using(var rng=System.Security.Cryptography.RandomNumberGenerator.Create()) rng.GetBytes(bytes);
            guest=BitConverter.ToString(bytes).Replace("-","").ToLowerInvariant();
            PlayerPrefs.SetString(Key+"guest",guest);
        }
        try { queue=JsonUtility.FromJson<Pending>(PlayerPrefs.GetString(Key+"queue","")); }
        catch(ArgumentException) { queue=null; }
        if(queue==null || queue.runs==null) queue=new Pending();
        Refresh();
    }
    public int Rank(int i)
    {
        if(board==null || board.scores==null) return -1;
        return i==5 ? board.mine : (i<board.scores.Length ? board.scores[i] : 0);
    }
    public void Submit(int metres,int coins,int level)
    {
        if(queue==null) return;
        queue.runs.Add(new Entry {id=Guid.NewGuid().ToString("N"),metres=metres,coins=coins,difficulty=level});
        if(queue.runs.Count>100) queue.runs.RemoveAt(0);
        Store();
        Refresh();
    }
    void Store() { PlayerPrefs.SetString(Key+"queue",JsonUtility.ToJson(queue)); PlayerPrefs.Save(); }
    public void Refresh() { if(queue!=null && !busy && isActiveAndEnabled) StartCoroutine(Sync()); }
    void Headers(UnityWebRequest request)
    {
        request.timeout=6; request.redirectLimit=0;
        request.SetRequestHeader("X-Metro-Guest",guest);
    }
    IEnumerator Sync()
    {
        busy=true;
        try
        {
            do
            {
                while(queue.runs.Count>0)
                {
                    Entry first=queue.runs[0];
                    using(var req=new UnityWebRequest(endpoint+"/api/runs","POST"))
                    {
                        Headers(req);
                        req.uploadHandler=new UploadHandlerRaw(Encoding.UTF8.GetBytes(JsonUtility.ToJson(first)));
                        req.downloadHandler=new DownloadHandlerBuffer();
                        req.SetRequestHeader("Content-Type","application/json");
                        yield return req.SendWebRequest();
                        if(req.result!=UnityWebRequest.Result.Success && req.responseCode!=400) {board=null;yield break;}
                        queue.runs.Remove(first); Store();
                    }
                }
                using(var req=UnityWebRequest.Get(endpoint+"/api/leaderboard"))
                {
                    Headers(req);
                    yield return req.SendWebRequest();
                    board=req.result==UnityWebRequest.Result.Success ? JsonUtility.FromJson<Board>(req.downloadHandler.text) : null;
                }
            } while(queue.runs.Count>0);
        }
        finally { busy=false; }
    }
}
