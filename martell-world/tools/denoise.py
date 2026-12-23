"""焼いた光の粒を Open Image Denoise で消す。面ごとに違う色を手がかりに渡し、隣の面へにじませない"""
import bpy, numpy as np, os, tempfile
def denoise(a, rects):
    H, W = a.shape[:2]; alb = np.zeros((H, W, 3), 'f'); rng = np.random.default_rng(1); a = a.astype('f').copy(); mask = np.zeros((H, W), bool)
    for x, y, w, h in rects: alb[y - 1:y + h + 1, x - 1:x + w + 1] = rng.uniform(.1, 1, 3); mask[y:y + h, x:x + w] = 1
    d = tempfile.mkdtemp(); sc = bpy.data.scenes.new('dn')
    def img(n, v):
        im = bpy.data.images.new(n, W, H, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.dstack([v, np.ones((H, W), 'f')]).ravel()); im.filepath_raw = f'{d}/{n}.exr'; im.file_format = 'OPEN_EXR'; im.save(); bpy.data.images.remove(im); r = bpy.data.images.load(f'{d}/{n}.exr'); r.colorspace_settings.name = 'Non-Color'; return r
    # 板に「焼いた光=発光」「面の色=拡散色」を貼り、Cycles の CPU ノイズ除去だけを使う
    I, L = img('col', a), img('alb', alb); me = bpy.data.meshes.new('p'); me.from_pydata([(-W / 2, -H / 2, 0), (W / 2, -H / 2, 0), (W / 2, H / 2, 0), (-W / 2, H / 2, 0)], [], [(0, 1, 2, 3)]); me.uv_layers.new(name='uv').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1]); ob = bpy.data.objects.new('p', me); sc.collection.objects.link(ob)
    M = bpy.data.materials.new('p'); M.use_nodes = True; nt = M.node_tree; nt.nodes.clear(); N = nt.nodes.new; K = nt.links.new; t1, t2 = N('ShaderNodeTexImage'), N('ShaderNodeTexImage'); t1.image, t2.image = I, L; t1.interpolation = t2.interpolation = 'Closest'; em, df, ad, ou = N('ShaderNodeEmission'), N('ShaderNodeBsdfDiffuse'), N('ShaderNodeAddShader'), N('ShaderNodeOutputMaterial')
    K(t1.outputs[0], em.inputs[0]); K(t2.outputs[0], df.inputs[0]); K(em.outputs[0], ad.inputs[0]); K(df.outputs[0], ad.inputs[1]); K(ad.outputs[0], ou.inputs[0]); M.cycles.emission_sampling = 'NONE'; me.materials.append(M)
    cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = max(W, H); cm = bpy.data.objects.new('c', cd); cm.location = (0, 0, 10); sc.collection.objects.link(cm); sc.camera = cm
    sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.resolution_percentage = 100; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = 1; c.use_adaptive_sampling = False; c.max_bounces = 0; c.pixel_filter_type = 'BOX'; c.filter_width = .01; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO'; c.denoising_use_gpu = False
    sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.filepath = f'{d}/out.exr'
    bpy.ops.render.render(write_still=True, scene=sc.name); r = bpy.data.images.load(f'{d}/out.exr'); r.colorspace_settings.name = 'Non-Color'; b = np.empty(H * W * 4, 'f'); r.pixels.foreach_get(b); b = b.reshape(H, W, 4)[:, :, :3]
    for im in (I, L, r): bpy.data.images.remove(im)
    bpy.data.scenes.remove(sc); bpy.data.materials.remove(M); return np.maximum(b, 0)
if __name__ == '__main__':
    import sys, pickle, time; from PIL import Image
    D = pickle.load(open(sys.argv[1], 'rb')); s = sys.argv[2]; a = D['res'][s, 'lm', 'night']; bpy.ops.wm.read_factory_settings(use_empty=True); t = time.time(); b = denoise(a, D['charts'][s]); print('sec', time.time() - t, a.mean(), b.mean()); f = lambda v: (np.clip(np.sqrt(np.clip(v.astype('f') / 3, 0, 1)), 0, 1) * 255).astype('u1'); Image.fromarray(np.hstack([f(a), f(b)])[:640]).save(sys.argv[3])
