#version 300 es

in vec2 v_texCoord;
uniform float u_wavelength;
uniform float u_apertureSize;
uniform vec2 u_incidentAngle;
uniform int u_resolution;
out vec4 fragColor;

void main() {
  // アパーチャ座標系に変換
  vec2 coord = (v_texCoord - 0.5) * u_apertureSize;
  float x = coord.x;
  float y = coord.y;
  
  float k = TWO_PI / u_wavelength;
  
  // 平面波: U₀(x,y) = exp(ik(x sin θₓ + y sin θᵧ))
  float phase = k * (x * sin(u_incidentAngle.x) + y * sin(u_incidentAngle.y));
  
  vec2 complex_amplitude = cpolar(1.0, phase);
  
  // 実部と虚部をRGに保存
  fragColor = vec4(complex_amplitude.x, complex_amplitude.y, 0.0, 1.0);
}
