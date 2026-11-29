"""Run with Blender --background --python tools/optimize-web-hearth.py."""
from pathlib import Path
import bpy
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'HearthWithKettleAndFi.glb'))
for obj in bpy.context.scene.objects:
 if obj.type!='MESH':continue
 bpy.context.view_layer.objects.active=obj
 modifier=obj.modifiers.new('Web detail budget','DECIMATE');modifier.ratio=.075
 bpy.ops.object.modifier_apply(modifier=modifier.name)
 print('Web hearth triangles',sum(len(p.vertices)-2 for p in obj.data.polygons),flush=True)
for image in bpy.data.images:
 if image.size[0]>2048 or image.size[1]>2048:
  ratio=2048/max(image.size);image.scale(round(image.size[0]*ratio),round(image.size[1]*ratio))
bpy.ops.export_scene.gltf(filepath=str(root/'web-assets/hearth.glb'),export_format='GLB',export_image_format='JPEG',export_jpeg_quality=88,export_keep_originals=False)
print('Web GLB bytes',(root/'web-assets/hearth.glb').stat().st_size,flush=True)
