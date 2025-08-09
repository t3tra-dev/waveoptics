#version 300 es
precision highp float;

in vec2 v_texCoord;
uniform sampler2D u_XYZ;
uniform float u_exposure;
uniform float u_gamma;
out vec4 fragColor;

// sRGB変換行列
const mat3 XYZ_to_sRGB = mat3(
  3.2406, -1.5372, -0.4986,
  -0.9689,  1.8758,  0.0415,
  0.0557, -0.2040,  1.0570
);

// sRGBガンマ関数
float sRGBGamma(float x) {
  if (x <= 0.0031308) {
    return 12.92 * x;
  } else {
    return 1.055 * pow(x, 1.0/2.4) - 0.055;
  }
}

void main() {
  vec3 XYZ = texture(u_XYZ, v_texCoord).rgb;
  
  // 露出調整
  XYZ *= u_exposure;
  
  // XYZ → linear RGB
  vec3 linearRGB = XYZ_to_sRGB * XYZ;
  
  // クランプ (色域外の色を処理)
  linearRGB = max(linearRGB, 0.0);
  
  // ガンマ補正
  vec3 sRGB;
  if (u_gamma > 0.0) {
    sRGB = pow(linearRGB, vec3(1.0 / u_gamma));
  } else {
    // 標準sRGBガンマ関数を使用
    sRGB = vec3(
      sRGBGamma(linearRGB.r),
      sRGBGamma(linearRGB.g),
      sRGBGamma(linearRGB.b)
    );
  }
  
  fragColor = vec4(sRGB, 1.0);
}