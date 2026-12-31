using System.Collections.Generic;
using UnityEngine;
using MetroDash;

public sealed class MetroMenu : MonoBehaviour
{
    Texture2D atlas;
    readonly Dictionary<string, Rect> frames = new Dictionary<string, Rect>();
    RunGame game;
    Rect safe;
    public void Initialize(RunGame owner)
    {
        game = owner;
        atlas = new Texture2D(2,2,TextureFormat.RGBA32,false);
        atlas.LoadImage(Resources.Load<TextAsset>("MetroDash/atlas").bytes, true);
        atlas.filterMode = FilterMode.Bilinear;
        atlas.wrapMode = TextureWrapMode.Clamp;
        foreach (string row in Resources.Load<TextAsset>("MetroDash/sprites").text.Split('\n'))
        {
            if (string.IsNullOrWhiteSpace(row)) continue;
            string[] cells = row.Trim().Split(' ');
            float x = int.Parse(cells[1]), y = int.Parse(cells[2]), w = int.Parse(cells[3]), h = int.Parse(cells[4]);
            frames.Add(cells[0], new Rect(x/atlas.width,1-(y+h)/atlas.height,w/atlas.width,h/atlas.height));
        }
        Layout();
    }
    public void Layout()
    {
        safe = Screen.safeArea;
        if (safe.width < 1 || safe.height < 1) safe = new Rect(0,0,Mathf.Max(1,Screen.width),Mathf.Max(1,Screen.height));
        game.Resize(safe.width / safe.height);
    }
    public void Tap(Vector2 point)
    {
        game.Tap((point.x - safe.xMin) * game.width / safe.width, (safe.yMax - point.y) * game.height / safe.height);
    }
    public void Draw(string id, Rect rect, float alpha)
    {
        GUI.color = new Color(1,1,1,alpha);
        GUI.DrawTextureWithTexCoords(rect, atlas, frames[id], true);
    }
    void OnGUI()
    {
        if (game == null || Event.current.type != EventType.Repaint) return;
        Matrix4x4 old = GUI.matrix;
        Color tint = GUI.color;
        GUI.matrix = Matrix4x4.TRS(new Vector3(safe.xMin, Screen.height - safe.yMax,0),Quaternion.identity,
            new Vector3(safe.width/(float)game.width,safe.height/(float)game.height,1));
        game.Hud();
        GUI.color = tint;
        GUI.matrix = old;
    }
    void OnDestroy() { if (atlas != null) Destroy(atlas); }
}
