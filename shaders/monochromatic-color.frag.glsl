#version 300 es
precision highp float;

in vec2 v_texCoord;
uniform sampler2D u_intensity;
uniform float u_wavelength;
uniform float u_exposure;
uniform sampler2D u_colorMatchingFunction;
uniform float u_wavelengthMin;
uniform float u_wavelengthMax;
out vec4 fragColor;

// XYZ→sRGB変換行列
const mat3 XYZ_to_sRGB = mat3(
  3.2406, -1.5372, -0.4986,
  -0.9689,  1.8758,  0.0415,
  0.0557, -0.2040,  1.0570
);

float sRGBGamma(float x) {
  if (x <= 0.0031308) {
    return 12.92 * x;
  } else {
    return 1.055 * pow(x, 1.0/2.4) - 0.055;
  }
}

// CIE1931
float gaussian(float x, float mu, float s1, float s2) {
  float sigma = x < mu ? s1 : s2;
  float exp_arg = -0.5 * pow((x - mu) / sigma, 2.0);
  return exp(exp_arg);
}

vec3 calculateCIE1931(float lambda) {
  // x̄(λ) 近似
  float x1 = gaussian(lambda, 442.0, 62.4, 37.4);
  float x2 = gaussian(lambda, 599.8, 26.4, 32.3);  
  float x3 = gaussian(lambda, 501.1, 49.0, 38.2);
  float xBar = 1.056 * x1 + 0.362 * x2 - 0.065 * x3;

  // ȳ(λ) 近似  
  float y1 = gaussian(lambda, 568.8, 21.3, 24.7);
  float y2 = gaussian(lambda, 530.9, 61.3, 32.2);
  float yBar = 0.821 * y1 + 0.286 * y2;

  // z̄(λ) 近似
  float z1 = gaussian(lambda, 437.0, 84.5, 27.8);
  float z2 = gaussian(lambda, 459.0, 38.5, 72.5);
  float zBar = 1.217 * z1 + 0.681 * z2;

  return max(vec3(0.0), vec3(xBar, yBar, zBar));
}

void main() {
  float intensity = texture(u_intensity, v_texCoord).r;
  intensity = intensity * u_exposure;
  
  // 波長から色空間座標を直接計算
  vec3 xyz = calculateCIE1931(u_wavelength);
  
  // 強度を適度に増幅 (多色光と統一)
  intensity = intensity * 8.0;
  
  // 強度をXYZに乗算
  xyz *= intensity;
  
  // XYZ → linear RGB変換
  vec3 linearRGB = XYZ_to_sRGB * xyz;
  linearRGB = max(linearRGB, 0.0);
  
  // ガンマ補正
  vec3 sRGB = vec3(
    sRGBGamma(linearRGB.r),
    sRGBGamma(linearRGB.g),
    sRGBGamma(linearRGB.b)
  );
  
  fragColor = vec4(sRGB, 1.0);
}
