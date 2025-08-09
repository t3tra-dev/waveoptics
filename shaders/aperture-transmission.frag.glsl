#version 300 es

in vec2 v_texCoord;
uniform sampler2D u_incidentReal;
uniform sampler2D u_incidentImag;
uniform sampler2D u_aperture;
uniform float u_apertureSize;
uniform int u_resolution;
out vec4 fragColor;

void main() {
  float incident_real = texture(u_incidentReal, v_texCoord).r;
  float incident_imag = texture(u_incidentImag, v_texCoord).r;
  vec2 incident = vec2(incident_real, incident_imag);
  
  // アパーチャの透過率を取得 (グレースケール値)
  vec4 aperture_data = texture(u_aperture, v_texCoord);
  float transmission = aperture_data.r; // 0(黒)=遮蔽, 1(白)=透過
  
  // 振幅透過率を適用
  vec2 transmitted = incident * transmission;
  
  // 実部と虚部をRGチャンネルに保存
  fragColor = vec4(transmitted.x, transmitted.y, 0.0, 1.0);
}
