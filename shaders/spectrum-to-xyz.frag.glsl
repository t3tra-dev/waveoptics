#version 300 es
precision highp float;

in vec2 v_texCoord;
uniform sampler2D u_spectrum0;
uniform sampler2D u_spectrum1;
uniform sampler2D u_spectrum2;
uniform sampler2D u_spectrum3;
uniform sampler2D u_spectrum4;
uniform sampler2D u_spectrum5;
uniform sampler2D u_spectrum6;
uniform sampler2D u_spectrum7;
uniform sampler2D u_spectrum8;
uniform sampler2D u_spectrum9;
uniform sampler2D u_spectrum10;
uniform sampler2D u_spectrum11;
uniform sampler2D u_spectrum12;
uniform sampler2D u_spectrum13;
uniform sampler2D u_spectrum14;
uniform sampler2D u_colorMatchingFunction;
uniform float u_wavelengths[15];
uniform float u_weights[15];
uniform int u_numWavelengths;
uniform float u_wavelengthMin;
uniform float u_wavelengthMax;
uniform float u_deltaLambda;
out vec4 fragColor;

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

vec3 sampleColorMatchingFunction(float wavelength) {
  return calculateCIE1931(wavelength);
}

float getSpectrumIntensity(int index) {
  if (index == 0) return texture(u_spectrum0, v_texCoord).r;
  else if (index == 1) return texture(u_spectrum1, v_texCoord).r;
  else if (index == 2) return texture(u_spectrum2, v_texCoord).r;
  else if (index == 3) return texture(u_spectrum3, v_texCoord).r;
  else if (index == 4) return texture(u_spectrum4, v_texCoord).r;
  else if (index == 5) return texture(u_spectrum5, v_texCoord).r;
  else if (index == 6) return texture(u_spectrum6, v_texCoord).r;
  else if (index == 7) return texture(u_spectrum7, v_texCoord).r;
  else if (index == 8) return texture(u_spectrum8, v_texCoord).r;
  else if (index == 9) return texture(u_spectrum9, v_texCoord).r;
  else if (index == 10) return texture(u_spectrum10, v_texCoord).r;
  else if (index == 11) return texture(u_spectrum11, v_texCoord).r;
  else if (index == 12) return texture(u_spectrum12, v_texCoord).r;
  else if (index == 13) return texture(u_spectrum13, v_texCoord).r;
  else if (index == 14) return texture(u_spectrum14, v_texCoord).r;
  else return 0.0;
}

void main() {
  vec3 XYZ = vec3(0.0);
  
  for (int i = 0; i < 15; i++) {
    if (i >= u_numWavelengths) break;
    
    float intensity = getSpectrumIntensity(i);
    intensity = intensity * intensity; // 振幅 → 強度
    
    vec3 cmf = sampleColorMatchingFunction(u_wavelengths[i]);
    
    // IMPL.md仕様: XYZ = Σ(w_i * I_i * cmf(λ_i) * Δλ)
    XYZ += u_weights[i] * intensity * cmf * u_deltaLambda;
  }
  
  // 適応的正規化 (強度に基づいて調整)
  float luminance = XYZ.y;
  if (luminance > 1e-6) {
    // 視覚的に適切な範囲にスケール
    XYZ = XYZ * 0.1; // 基本スケーリング
  } else {
    // 非常に暗い場合は増幅
    XYZ = XYZ * 10.0;
  }
  
  fragColor = vec4(XYZ, 1.0);
}
