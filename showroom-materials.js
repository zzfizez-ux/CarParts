// The source meshes already contain roof, glazing and tire geometry. Normalize
// their materials before showing the viewer so those surfaces remain visible.
const paintX5 = [[0.38, 0.021, 0.027, 1], 0.28, 0.37];
const smokedGlass = [[0.032, 0.051, 0.073, 1], 0.08, 0.29];
const tire = [[0.028, 0.029, 0.032, 1], 0, 0.86];
const corrections = {
  x5: {
    M_E_common_Paint: paintX5,
    'M_I_common_general.002': paintX5,
    M_E_common_Glass_1sided: smokedGlass,
    M_E_common_Glass_2sided_dark: smokedGlass,
    M_E_common_Tire: tire,
  },
  m3: {
    mat_237_41: [[0.086, 0.139, 0.22, 1], 0.32, 0.35],
    mat_237_79: [[0.037, 0.042, 0.049, 1], 0.04, 0.44],
    Merged_materials: smokedGlass,
    mat_237_14: smokedGlass,
    mat_237_74: tire,
  },
  model3: {
    Geoextwindow0021Mtl: smokedGlass,
    Geodoorl2sub31Mtl: smokedGlass,
    Geodoorr2sub31Mtl: smokedGlass,
    Tire1Mtl: tire,
    Geohoodsub00021Mtl: [[0.24, 0.253, 0.276, 1], 0.34, 0.35],
    Geodoorl2sub11Mtl: [[0.24, 0.253, 0.276, 1], 0.34, 0.35],
  },
};

export function restoreShowroomMaterials(model, car) {
  for (const material of model.materials) {
    const correction = corrections[car]?.[material.name];
    if (!correction) continue;
    const [color, metal, roughness] = correction;
    const surface = material.pbrMetallicRoughness;
    surface.baseColorTexture?.setTexture(null);
    surface.metallicRoughnessTexture?.setTexture(null);
    surface.setBaseColorFactor(color);
    surface.setMetallicFactor(metal);
    surface.setRoughnessFactor(roughness);
    material.setAlphaMode('OPAQUE');
  }
}
