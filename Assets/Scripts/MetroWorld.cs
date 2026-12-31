using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEngine;
using UnityEngine.Rendering;

// One shared mesh per model and a reusable renderer pool. No colliders or physics tick.
public sealed class MetroWorld : MonoBehaviour
{
    readonly Dictionary<string, Mesh> meshes = new Dictionary<string, Mesh>();
    readonly List<MeshFilter> slots = new List<MeshFilter>();
    Camera view;
    Material paint, sky;
    int used;

    public void Initialize()
    {
        GameObject cameraRoot = new GameObject("Metro Camera");
        cameraRoot.transform.SetParent(transform, false);
        cameraRoot.tag = "MainCamera";
        view = cameraRoot.AddComponent<Camera>();
        cameraRoot.AddComponent<AudioListener>();
        view.clearFlags = CameraClearFlags.SolidColor;
        view.backgroundColor = new Color(.2f, .75f, 1f);
        view.nearClipPlane = .1f;
        view.farClipPlane = 270;
        view.allowHDR = false;
        paint = new Material(Resources.Load<Shader>("MetroDash/Coastal"));
        sky = new Material(paint);
        sky.SetFloat("_Sky", 1);
        sky.renderQueue = 1000;
        var data = Resources.Load<TextAsset>("MetroDash/models");
        using (var stream = new BinaryReader(new MemoryStream(data.bytes)))
        {
            int count = stream.ReadInt32();
            for (int j = 0; j < count; j++)
            {
                string id = Encoding.ASCII.GetString(stream.ReadBytes(stream.ReadInt32()));
                int n = stream.ReadInt32(), indices = stream.ReadInt32();
                var positions = new Vector3[n];
                var colors = new Color32[n];
                var triangles = new int[indices];
                for (int i = 0; i < n; i++)
                {
                    positions[i] = new Vector3(stream.ReadSingle(),stream.ReadSingle(),stream.ReadSingle());
                    colors[i] = new Color32(stream.ReadByte(),stream.ReadByte(),stream.ReadByte(),stream.ReadByte());
                }
                for (int i = 0; i < indices; i++) triangles[i] = stream.ReadUInt16();
                var mesh = new Mesh { name = id, vertices = positions, colors32 = colors, triangles = triangles };
                mesh.RecalculateBounds();
                mesh.UploadMeshData(true);
                meshes.Add(id, mesh);
            }
        }
    }

    public void Begin(Vector3 position, Quaternion rotation, float fieldOfView, bool high)
    {
        used = 0;
        view.transform.SetPositionAndRotation(position, rotation);
        view.fieldOfView = fieldOfView;
        view.allowMSAA = high;
    }
    public void Place(string id, Vector3 position, Quaternion rotation, Vector3 size)
    {
        if (used == slots.Count)
        {
            var go = new GameObject("Metro mesh");
            go.transform.SetParent(transform, false);
            var filter = go.AddComponent<MeshFilter>();
            var renderer = go.AddComponent<MeshRenderer>();
            renderer.shadowCastingMode = ShadowCastingMode.Off;
            renderer.receiveShadows = false;
            renderer.lightProbeUsage = LightProbeUsage.Off;
            renderer.reflectionProbeUsage = ReflectionProbeUsage.Off;
            renderer.sharedMaterial = id == "sky" ? sky : paint; // sky is always the first draw
            slots.Add(filter);
        }
        MeshFilter slot = slots[used++];
        Mesh m = meshes[id];
        if (slot.sharedMesh != m) slot.sharedMesh = m;
        if (!slot.gameObject.activeSelf) slot.gameObject.SetActive(true);
        slot.transform.SetPositionAndRotation(position, rotation);
        slot.transform.localScale = size;
    }
    public void End()
    {
        for (int i = used; i < slots.Count && slots[i].gameObject.activeSelf; i++)
            slots[i].gameObject.SetActive(false);
    }
    void OnDestroy()
    {
        foreach (Mesh m in meshes.Values) Destroy(m);
        if (paint != null) Destroy(paint);
        if (sky != null) Destroy(sky);
    }
}
