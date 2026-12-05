"""Video Style Studio helpers for photoreal Blender scenes (Blender 4.2+ / 5.x).

A scene is a Python file that builds a set once, then defines one function per narration line:
    shot(p, t)  ->  p = 0..1 progress through the shot, t = seconds.
Each frame is rendered by setting the scene state for time t and rendering one still, exactly like the
Three.js contract, so word-timed moves, stills previews and the critique loop work the same way.

Run with render_blender.mjs (it passes the arguments after `--`):
    blender -b -P scene.py -- --out=frames --fps=30 --size=1080x1920 [--frames=2,8.5] [--engine=EEVEE|CYCLES] [--samples=64]

Minimal scene:
    import sys, os; sys.path.insert(0, os.environ['VSS_BLENDER_LIB'])
    import vss
    vss.setup()                                   # fresh scene, render settings from the command line
    vss.world_hdri('assets/studio_small_09_2k.hdr')
    ground = vss.plane(size=20, material=vss.pbr('assets', 'concrete_floor_02', '2k'))
    tim = vss.load_timings('timings.json', end=lambda total: total + 1)
    cam = vss.camera()
    def s1(p, t): vss.look(cam, (0, -4, 1.6), (0, 0, 1.2), lens=50)
    vss.run(tim, [s1])
"""
import bpy, json, math, os, sys
from mathutils import Vector

# ---------- arguments ----------
ARGS = {}
for a in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []):
    if a.startswith('--') and '=' in a:
        k, v = a[2:].split('=', 1)
        ARGS[k] = v

def arg(name, default=None):
    return ARGS.get(name, default)

# ---------- maths / timing (same helpers as lib/core.js) ----------
def clamp01(x): return max(0.0, min(1.0, x))
def ease(x): return x * x * (3 - 2 * x)
def lerp(a, b, k): return a + (b - a) * k
def lerp3(a, b, k): return tuple(lerp(a[i], b[i], k) for i in range(3))
def after(t, at, length): return ease(clamp01((t - at) / length))

class Timing:
    def __init__(self, shots, total, end):
        self.shots, self.total, self.length = shots, total, end
    def word_time(self, i, word):
        """Start of the first word in shot i (0-based) that starts with `word` (case and punctuation ignored)."""
        norm = lambda w: ''.join(c for c in w.lower() if c.isalnum() or c == "'")
        for w in self.shots[i]['words']:
            if norm(w['w']).startswith(norm(word)):
                return w['from']
        return self.shots[i]['from']
    def shot_at(self, t):
        i = next((k for k, s in enumerate(self.shots) if t < s['to']), len(self.shots) - 1)
        s = self.shots[i]
        to = max(s['to'], self.length) if i == len(self.shots) - 1 else s['to']
        return i, clamp01((t - s['from']) / max(1e-6, to - s['from']))

def load_timings(path='timings.json', end=None):
    """Narration timing from narrate.mjs. end: video length, or a function of the narration total."""
    if not os.path.exists(path):  # no narration (tests, silent shots): one shot of the requested length
        n = end if isinstance(end, (int, float)) else 1.0
        d = {'total': n, 'shots': [{'from': 0, 'to': n, 'text': '', 'words': []}]}
    else:
        with open(path, encoding='utf8') as f:
            d = json.load(f)
    total = d['total']
    length = end(total) if callable(end) else (end or total)
    return Timing(d['shots'], total, length)

# ---------- scene, render settings ----------
def setup(engine=None, samples=None):
    """Empty scene with render settings from the command line (or the defaults: EEVEE, 1080x1920, 30 fps)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _enable_mpfb()
    sc = bpy.context.scene
    w, h = (int(x) for x in arg('size', '1080x1920').split('x'))
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.fps = int(arg('fps', 30))
    sc.render.image_settings.file_format = 'PNG'
    sc.view_settings.view_transform = arg('view', 'AgX')  # AgX: filmic highlights; Standard: punchier, more saturated
    sc.view_settings.exposure = float(arg('exposure', 0))  # stops; match the style's measured brightness
    for look in ('AgX - Punchy', 'Punchy', 'AgX - Medium High Contrast'):  # saturated, Shorts-friendly colour
        try: sc.view_settings.look = look; break
        except TypeError: pass
    engine = (engine or arg('engine', 'EEVEE')).upper()
    samples = int(samples or arg('samples', 64 if engine == 'CYCLES' else 48))
    if engine == 'CYCLES':
        sc.render.engine = 'CYCLES'
        sc.cycles.samples = samples
        sc.cycles.use_denoising = True
        sc.cycles.device = _gpu() and 'GPU' or 'CPU'
    else:
        sc.render.engine = 'BLENDER_EEVEE'
        ee = sc.eevee
        ee.taa_render_samples = samples
        for attr, val in (('use_raytracing', True), ('use_shadows', True), ('use_gtao', True)):
            if hasattr(ee, attr): setattr(ee, attr, val)
    return sc

def _gpu():
    """Turn on the fastest GPU backend Cycles can see (OptiX, then CUDA, HIP, Metal, oneAPI)."""
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
    except KeyError:
        return False
    for kind in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            devs = [d for d in prefs.devices if d.type == kind]
            if devs:
                for d in prefs.devices: d.use = d.type == kind
                return True
        except Exception:
            pass
    return False

def _enable_mpfb():
    """read_factory_settings drops user add-ons; re-enable MPFB if it is installed."""
    import addon_utils
    for mod in addon_utils.modules():
        if mod.__name__.endswith('.mpfb') or mod.__name__ == 'mpfb':
            try: addon_utils.enable(mod.__name__, default_set=True)
            except Exception as e: print('[vss] MPFB not enabled:', e)

# ---------- world, materials, objects ----------
def world_hdri(path, strength=1.0, rotation_deg=0.0, show=True):
    """Image-based lighting from an .hdr (node assets.mjs get <hdri-id> assets). show=False lights only."""
    w = bpy.data.worlds.new('World'); bpy.context.scene.world = w; w.use_nodes = True
    nt = w.node_tree; nt.nodes.clear()
    env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(os.path.abspath(path))
    mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord')
    mp.inputs['Rotation'].default_value[2] = math.radians(rotation_deg)
    bg = nt.nodes.new('ShaderNodeBackground'); bg.inputs['Strength'].default_value = strength
    out = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
    nt.links.new(env.outputs['Color'], bg.inputs['Color'])
    if show:
        nt.links.new(bg.outputs['Background'], out.inputs['Surface'])
    else:  # light the scene with the HDRI but show a flat colour behind it
        mix = nt.nodes.new('ShaderNodeMixShader'); lp = nt.nodes.new('ShaderNodeLightPath'); flat = nt.nodes.new('ShaderNodeBackground')
        flat.inputs['Color'].default_value = (0.25, 0.55, 0.95, 1); w['flat'] = flat.name
        nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac']); nt.links.new(bg.outputs['Background'], mix.inputs[1])
        nt.links.new(flat.outputs['Background'], mix.inputs[2]); nt.links.new(mix.outputs['Shader'], out.inputs['Surface'])
    return w

def backdrop_gradient(top=(0.08, 0.46, 0.84), bottom=(0.66, 0.86, 1.0)):
    """Vertical screen-space gradient behind a world_hdri(show=False), e.g. Zack D. Films' sky blue."""
    w = bpy.context.scene.world; nt = w.node_tree; flat = nt.nodes[w['flat']]
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*bottom, 1); ramp.color_ramp.elements[1].color = (*top, 1)
    nt.links.new(tc.outputs['Window'], sep.inputs['Vector']); nt.links.new(sep.outputs['Y'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], flat.inputs['Color'])

def backdrop_color(rgb):
    """Set the flat background colour behind a world_hdri(show=False) (e.g. Zack D. Films sky blue)."""
    w = bpy.context.scene.world
    w.node_tree.nodes[w['flat']].inputs['Color'].default_value = (*rgb, 1)

def pbr(folder, asset_id, res='2k', scale=1.0, displacement=0.0):
    """Principled material from Poly Haven maps (node assets.mjs get <texture-id> <folder> --res=2k)."""
    m = bpy.data.materials.new(asset_id); m.use_nodes = True
    nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
    nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
    def tex(mapname, non_color=False):
        p = os.path.join(folder, f'{asset_id}_{mapname}_{res}.jpg')
        if not os.path.exists(p): return None
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.abspath(p))
        if non_color: n.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(mp.outputs['Vector'], n.inputs['Vector']); return n
    if (d := tex('diff')): nt.links.new(d.outputs['Color'], bsdf.inputs['Base Color'])
    if (r := tex('rough', True)): nt.links.new(r.outputs['Color'], bsdf.inputs['Roughness'])
    if (n := tex('nor_gl', True)):
        nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    if displacement and (dp := tex('disp', True)):
        dn = nt.nodes.new('ShaderNodeDisplacement'); dn.inputs['Scale'].default_value = displacement
        nt.links.new(dp.outputs['Color'], dn.inputs['Height']); nt.links.new(dn.outputs['Displacement'], nt.nodes['Material Output'].inputs['Displacement'])
    return m

def material(name, color, roughness=0.5, metallic=0.0, **inputs):
    """Simple Principled material. Extra inputs by name, e.g. subsurface_weight=0.3, coat_weight=0.5."""
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = roughness; b.inputs['Metallic'].default_value = metallic
    for k, v in inputs.items():
        label = ' '.join(x.capitalize() for x in k.split('_'))
        if label in b.inputs: b.inputs[label].default_value = v
    return m

def organic(m, scale=30.0, bump=0.35, vary=0.18, detail=8.0, world=False):
    """Wet organic surface for a material: noise bump (pores, folds) and blotchy colour variation.
    scale is in cycles per metre, so set it from the object's real size. world=True for static, stretched objects
    (scaled cubes): object space would stretch the pattern with the scale; moving objects keep object space."""
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeNewGeometry' if world else 'ShaderNodeTexCoord'); co = tc.outputs['Position' if world else 'Object']
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = detail
    vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = scale * 2.5
    nt.links.new(co, nz.inputs['Vector']); nt.links.new(co, vo.inputs['Vector'])
    # height = noise + 0.3 * cells: soft folds with a hint of cellular pores (more cells reads as hammered metal)
    mixh = nt.nodes.new('ShaderNodeMath'); mixh.operation = 'MULTIPLY_ADD'; mixh.inputs[1].default_value = 0.3
    nt.links.new(vo.outputs['Distance'], mixh.inputs[0]); nt.links.new(nz.outputs['Fac'], mixh.inputs[2])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 1.0 / scale
    nt.links.new(mixh.outputs['Value'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    if vary:
        base = tuple(b.inputs['Base Color'].default_value)
        ramp = nt.nodes.new('ShaderNodeValToRGB'); e = ramp.color_ramp.elements
        e[0].color = (*(c * (1 - vary) for c in base[:3]), 1); e[1].color = (*(min(1, c * (1 + vary)) for c in base[:3]), 1)
        nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    return m

def plane(size=10, location=(0, 0, 0), material=None):
    bpy.ops.mesh.primitive_plane_add(size=size, location=location); o = bpy.context.object
    if material: o.data.materials.append(material)
    return o

def import_gltf(path, location=(0, 0, 0), scale=1.0):
    """Import a glTF/GLB (e.g. a Poly Haven model). Returns the imported root objects."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(path))
    new = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new if o.parent is None]
    for o in roots: o.location = location; o.scale = (scale, scale, scale)
    return roots

def sun(strength=3.0, angle_deg=(45, 0, 30), soft=2.0):
    d = bpy.data.lights.new('Sun', 'SUN'); d.energy = strength; d.angle = math.radians(soft)
    o = bpy.data.objects.new('Sun', d); bpy.context.scene.collection.objects.link(o); o.rotation_euler = [math.radians(a) for a in angle_deg]
    return o

def area_light(location, target, power=500, size=2.0, color=(1, 1, 1)):
    d = bpy.data.lights.new('Area', 'AREA'); d.energy = power; d.size = size; d.color = color
    o = bpy.data.objects.new('Area', d); bpy.context.scene.collection.objects.link(o); o.location = location
    _aim(o, target); return o

# ---------- photoreal humans (MPFB, CC0 MakeHuman assets) ----------
def human(gender=0.0, age=0.5, muscle=0.5, weight=0.5, height=0.5, skin=None, clothes=(), eyebrows=None, eyelashes=None, hair=None, location=(0, 0, 0), rig='default'):
    """A realistic human built with MPFB. gender 0 = female, 1 = male; others 0..1. Asset names are files in the
    installed MakeHuman packs (install_asset_packs.py). Always dress characters, and skip skins named
    "with_genitals". rig: MPFB skeleton ('default', 'mixamo', 'cmu_mb', None); added before the clothes so they follow
    the body. Returns the body mesh; its skeleton is rig_of(body)."""
    from bl_ext.blender_org.mpfb.services.humanservice import HumanService
    from bl_ext.blender_org.mpfb.services.assetservice import AssetService
    macro = {'gender': gender, 'age': age, 'muscle': muscle, 'weight': weight, 'height': height,
             'proportions': 0.5, 'cupsize': 0.5, 'firmness': 0.5, 'race': {'african': 0.33, 'asian': 0.33, 'caucasian': 0.34}}
    body = HumanService.create_human(macro_detail_dict=macro, scale=0.1)
    if rig:
        HumanService.add_builtin_rig(body, rig)
    (body.parent or body).location = location
    ext = lambda name, e: name if name.endswith(e) else name + e  # MPFB looks assets up by file name
    if skin:
        path = AssetService.find_asset_absolute_path(ext(skin, '.mhmat'), 'skins')
        if path: HumanService.set_character_skin(path, body, skin_type='ENHANCED_SSS')
        else: print('[vss] skin not found:', skin)
    for kind, name in (('eyebrows', eyebrows), ('eyelashes', eyelashes), ('hair', hair)):
        if name:
            p = AssetService.find_asset_absolute_path(ext(name, '.mhclo'), kind)
            if p: HumanService.add_mhclo_asset(p, body, asset_type=kind.capitalize())
            else: print(f'[vss] {kind} not found:', name)
    for name in clothes:
        p = AssetService.find_asset_absolute_path(ext(name, '.mhclo'), 'clothes')
        if p: HumanService.add_mhclo_asset(p, body, asset_type='Clothes')
        else: print('[vss] clothes not found:', name)
    return body

def list_assets(kind):
    """Names of installed MakeHuman assets of a kind: skins, clothes, hair, eyebrows, eyelashes, eyes."""
    from bl_ext.blender_org.mpfb.services.assetservice import AssetService
    files = AssetService.list_mhmat_assets(kind) if kind == 'skins' else AssetService.list_mhclo_assets(kind)
    return sorted({os.path.splitext(os.path.basename(str(f)))[0] for f in files})

def rig_of(body):
    """The skeleton (armature) a human() was rigged with."""
    return body.parent if body.parent and body.parent.type == 'ARMATURE' else None

def pose(body, bones, reset=False):
    """Set joint rotations in degrees, e.g. pose(man, {'upperarm01.L': (0, 0, -70)}). Bone names follow the MPFB
    default rig: upperarm01/02, lowerarm01/02, clavicle, shoulder01, hand, spine01-05, neck01-03, head,
    upperleg01/02, lowerleg01/02 (with .L / .R). reset=True clears all other rotations first."""
    rig = rig_of(body)
    if reset:
        for pb in rig.pose.bones: pb.rotation_mode = 'XYZ'; pb.rotation_euler = (0, 0, 0)
    for name, rot in bones.items():
        pb = rig.pose.bones[name]; pb.rotation_mode = 'XYZ'; pb.rotation_euler = [math.radians(a) for a in rot]

def bone_world(body, name, end='tail'):
    """World position of a bone's head or tail after posing (e.g. a fingertip: 'finger2-3.R', end='tail')."""
    bpy.context.view_layer.update()
    rig = rig_of(body); pb = rig.pose.bones[name]
    return rig.matrix_world @ (pb.tail if end == 'tail' else pb.head)

def bone_axes(body, name):
    """World-space (x, y, z) unit axes of a posed bone: y runs along the bone; use x/z to find palm or nail sides."""
    bpy.context.view_layer.update()
    rig = rig_of(body); m = (rig.matrix_world @ rig.pose.bones[name].matrix).to_3x3().normalized()
    return m.col[0].copy(), m.col[1].copy(), m.col[2].copy()  # columns are views into a temporary matrix: copy them

# ---------- camera ----------
def _aim(obj, target, up=None):
    d = (Vector(target) - obj.location).normalized()
    if up is None:
        obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return
    from mathutils import Matrix
    x = d.cross(Vector(up)).normalized(); y = x.cross(d)  # camera looks down -Z with +Y up on screen
    obj.rotation_euler = Matrix((x, y, -d)).transposed().to_euler()

def camera(lens=50, dof=None):
    cd = bpy.data.cameras.new('Camera'); cd.lens = lens
    # Default near clip (0.1 m) cuts away macro subjects a few cm from the lens.
    cd.clip_start = 0.001; cd.clip_end = 1000
    if dof:
        cd.dof.use_dof = True; cd.dof.aperture_fstop = dof
    o = bpy.data.objects.new('Camera', cd); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o
    return o

def look(cam, pos, target, lens=None, focus=None, up=None):
    """Place the camera at pos looking at target. up: world direction that points up on screen (rolls the camera).
    focus: distance or a point for depth of field."""
    cam.location = pos; _aim(cam, target, up)
    if lens: cam.data.lens = lens
    if cam.data.dof.use_dof:
        f = focus if focus is not None else target
        cam.data.dof.focus_distance = f if isinstance(f, (int, float)) else (Vector(f) - Vector(pos)).length

def move_cam(cam, keys, lens=None):
    """Chained moves like lib/core.js moveCam: keys = [(pos, target), (pos2, target2, weight2), ...]."""
    pos, tgt = keys[0][0], keys[0][1]
    for p2, t2, k in keys[1:]:
        pos, tgt = lerp3(pos, p2, k), lerp3(tgt, t2, k)
    look(cam, pos, tgt, lens)

# ---------- the render loop ----------
def run(timing, shots, before=None):
    """Render every frame (or only --frames=t1,t2 as stills) to --out as f00000.png... Each frame calls
    before(t) (optional) and then shots[i](p, t) for the shot at time t."""
    sc = bpy.context.scene; fps = sc.render.fps
    out = os.path.abspath(arg('out', 'frames')); os.makedirs(out, exist_ok=True)
    stills = arg('frames')
    times = [float(x) for x in stills.split(',')] if stills else [f / fps for f in range(int(math.ceil(timing.length * fps)))]
    for n, t in enumerate(times):
        sc.frame_set(int(round(t * fps)))  # keeps any keyframed animation (e.g. rig actions) in step
        i, p = timing.shot_at(t)
        if before: before(t)
        shots[i](p, t)
        sc.render.filepath = os.path.join(out, f'f{n:05d}.png')
        bpy.ops.render.render(write_still=True)
        print(f'[vss] frame {n + 1}/{len(times)}  t={t:.2f}s  shot {i + 1}', flush=True)
