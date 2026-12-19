<template>
  <el-dialog
    v-model="visible"
    :title="isEdit ? '编辑成员' : '新增成员'"
    width="min(1180px, 94vw)"
    class="member-edit-dialog"
    destroy-on-close
    :close-on-click-modal="false"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="90px" class="member-edit__form">
      <div class="member-edit">
        <!-- 左侧：基础信息 -->
        <div class="member-edit__left">
          <el-row :gutter="16">
            <el-col :span="12">
              <el-form-item label="所属家族" prop="familyId">
                <el-select v-model="form.familyId" placeholder="请选择家族" filterable style="width: 100%">
                  <el-option v-for="item in familyOptions" :key="item.id" :label="item.name" :value="item.id" />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="姓名" prop="name">
                <el-input v-model="form.name" placeholder="成员姓名" maxlength="100" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="字/号/别称">
                <el-input v-model="form.alias" placeholder="如：字子瑜" maxlength="200" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="性别">
                <el-select v-model="form.gender" placeholder="请选择" clearable style="width: 100%">
                  <el-option label="男" value="M" />
                  <el-option label="女" value="F" />
                  <el-option label="未知" value="未知" />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="代数">
                <el-input-number
                  v-model="form.generationNum"
                  :min="1"
                  :max="999"
                  controls-position="right"
                  placeholder="第几代（1 = 始祖）"
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="字辈">
                <el-input v-model="form.generationName" placeholder="如：玄字辈（可选）" maxlength="50" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="身份/头衔">
                <el-input v-model="form.title" placeholder="如：家主 / 嫡长子 / 大长老" maxlength="100" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="角色定位">
                <el-select v-model="form.roleType" placeholder="请选择" clearable style="width: 100%">
                  <el-option v-for="item in memberRoleDict" :key="item.value" :label="item.label" :value="item.value" />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="年龄">
                <el-input-number v-model="form.age" :min="0" :max="9999" controls-position="right" style="width: 100%" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="排序">
                <el-input-number v-model="form.sort" :min="0" :max="9999" controls-position="right" style="width: 100%" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="是否家主">
                <el-switch v-model="form.isHead" :active-value="1" :inactive-value="0" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="核心角色">
                <el-switch v-model="form.isCore" :active-value="1" :inactive-value="0" />
              </el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item label="性格标签">
                <el-select
                  v-model="form.personality"
                  multiple
                  filterable
                  allow-create
                  default-first-option
                  :reserve-keyword="false"
                  placeholder="输入后回车创建标签"
                  style="width: 100%"
                >
                  <el-option v-for="tag in personalityOptions" :key="tag" :label="tag" :value="tag" />
                </el-select>
              </el-form-item>
            </el-col>
          </el-row>
        </div>
        <!-- 右侧：头像 + 长文本 -->
        <div class="member-edit__right">
          <el-form-item label="头像">
            <div class="avatar-upload">
              <el-image
                v-if="form.avatar"
                :src="form.avatar"
                :preview-src-list="[form.avatar]"
                preview-teleported
                fit="cover"
                class="avatar-preview"
              />
              <el-upload :show-file-list="false" accept="image/*" :before-upload="handleAvatarUpload">
                <el-button size="small" type="primary" plain :loading="avatarUploading">
                  {{ form.avatar ? "更换" : "上传头像" }}
                </el-button>
              </el-upload>
              <el-button v-if="form.avatar" size="small" link type="danger" @click="form.avatar = ''">清除</el-button>
            </div>
          </el-form-item>
          <el-form-item label="外貌描述" class="member-edit__block">
            <el-input
              v-model="form.appearance"
              type="textarea"
              resize="none"
              maxlength="10000"
              placeholder="外貌、衣着、气质特征"
            />
          </el-form-item>
          <el-form-item label="人物小传" class="member-edit__block">
            <el-input
              v-model="form.bio"
              type="textarea"
              resize="none"
              maxlength="20000"
              placeholder="人物经历、性格背景、剧情作用（支持 Markdown）"
            />
          </el-form-item>
        </div>
      </div>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="handleSubmit">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts" name="novelMemberEditDialog">
import { ElMessage } from "element-plus";
import { computed, reactive, ref, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";

import { getFamilyListApi } from "@/api/modules/novelFamily";
import { addMemberApi, getMemberDetailApi, updateMemberApi } from "@/api/modules/novelMember";
import { uploadImg } from "@/api/modules/upload";
import { NovelFamily, NovelMember } from "@/api/interface";
import { useDict } from "@/hooks/useDict";

const props = defineProps<{ visible: boolean; memberId: number; defaultFamilyId?: number; novelId?: number }>();
const emit = defineEmits<{ "update:visible": [value: boolean]; saved: [] }>();

const { novel_member_role: memberRoleDict } = useDict("novel_member_role");

const isEdit = computed(() => props.memberId > 0);
const visible = computed({
  get: () => props.visible,
  set: value => emit("update:visible", value)
});

const formRef = ref<FormInstance>();
const saving = ref(false);
const avatarUploading = ref(false);
const familyOptions = ref<NovelFamily.ResFamilyList[]>([]);
const personalityOptions = ref<string[]>([
  "隐忍",
  "果决",
  "谋略",
  "坦荡",
  "偏执",
  "温润",
  "冷傲",
  "张扬",
  "护短",
  "怯懦",
  "圆滑",
  "赤诚"
]);

const form = reactive<NovelMember.ReqSaveMember & { generationNum?: number }>({
  familyId: undefined,
  name: "",
  alias: "",
  gender: "",
  generation: "",
  generationNum: undefined,
  generationName: "",
  title: "",
  roleType: "",
  age: undefined,
  personality: [],
  appearance: "",
  bio: "",
  avatar: "",
  isHead: 0,
  isCore: 0,
  sort: 0
});

const rules: FormRules = {
  familyId: [{ required: true, message: "请选择所属家族", trigger: "change" }],
  name: [{ required: true, message: "请输入成员姓名", trigger: "blur" }]
};

const normalizeGender = (value?: string) => {
  if (!value) return "";
  if (value === "男") return "M";
  if (value === "女") return "F";
  return value;
};

// 头像上传：复用现有上传接口，成功后回填 CDN URL
const handleAvatarUpload = async (file: File) => {
  avatarUploading.value = true;
  try {
    const fd = new FormData();
    fd.append("file", file);
    const { data } = await uploadImg(fd);
    form.avatar = data.fileUrl;
  } finally {
    avatarUploading.value = false;
  }
  // 阻止 el-upload 默认上传行为
  return false;
};

const loadFamilyOptions = async () => {
  const { data } = await getFamilyListApi({
    pageNum: 1,
    pageSize: 200,
    novelId: props.novelId || undefined
  });
  familyOptions.value = data.list || [];
};

watch(
  () => props.visible,
  async open => {
    if (!open) return;
    await loadFamilyOptions();
    if (isEdit.value) {
      const { data } = await getMemberDetailApi(props.memberId);
      Object.assign(form, {
        familyId: data.familyId,
        name: data.name,
        alias: data.alias || "",
        gender: normalizeGender(data.gender),
        generation: data.generation || "",
        generationNum: data.generation ? Number(String(data.generation).replace(/[^\d]/g, "")) || undefined : undefined,
        generationName: data.generationName || "",
        title: data.title || "",
        roleType: data.roleType || "",
        age: data.age ?? undefined,
        personality: data.personality || [],
        appearance: data.appearance || "",
        bio: data.bio || "",
        avatar: data.avatar || "",
        isHead: data.isHead ?? 0,
        isCore: data.isCore ?? 0,
        sort: data.sort ?? 0
      });
    } else {
      Object.assign(form, {
        familyId: props.defaultFamilyId || undefined,
        name: "",
        alias: "",
        gender: "",
        generation: "",
        generationNum: undefined,
        generationName: "",
        title: "",
        roleType: "",
        age: undefined,
        personality: [],
        appearance: "",
        bio: "",
        avatar: "",
        isHead: 0,
        isCore: 0,
        sort: 0
      });
    }
    formRef.value?.clearValidate();
  }
);

const handleSubmit = async () => {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  saving.value = true;
  // 代数为纯数字字符串，空值提交空串以支持清空
  const { generationNum, ...rest } = form;
  const payload: NovelMember.ReqSaveMember = {
    ...rest,
    generation: generationNum !== undefined && generationNum !== null ? String(generationNum) : ""
  };
  try {
    if (isEdit.value) {
      await updateMemberApi(props.memberId, payload);
    } else {
      await addMemberApi(payload);
    }
    ElMessage.success("保存成功");
    visible.value = false;
    emit("saved");
  } finally {
    saving.value = false;
  }
};
</script>

<style scoped>
/* 弹窗内容固定在视口内，左右分栏展示，避免出现滚动 */
.member-edit-dialog :deep(.el-dialog__body) {
  height: calc(100vh - 240px);
  min-height: 420px;
  padding-top: 12px;
  overflow: hidden;
}
.member-edit__form,
.member-edit {
  height: 100%;
}
.member-edit {
  display: flex;
  gap: 24px;
}
.member-edit__left {
  flex: 0 0 54%;
  min-width: 0;
}
.member-edit__right {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.member-edit__block {
  display: flex;
  flex: 1;
  flex-direction: column;
  margin-bottom: 0;
}
.member-edit__block :deep(.el-form-item__content) {
  flex: 1;
  min-height: 0;
}
.member-edit__block :deep(.el-textarea),
.member-edit__block :deep(.el-textarea__inner) {
  height: 100%;
}
.avatar-upload {
  display: flex;
  gap: 10px;
  align-items: center;
}
.avatar-preview {
  width: 64px;
  height: 64px;
  cursor: pointer;
  border-radius: 50%;
}
</style>
